"use server";

import { db } from "@/lib/prisma";
import { auth } from "@clerk/nextjs/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Using the reliable gemini-2.5-pro model for stability with complex requests (20 questions + explanations).
const model = genAI.getGenerativeModel({ model: "gemini-2.5-pro" }); 

/**
 * Helper function to wait for a specified number of milliseconds.
 * @param {number} ms - milliseconds to wait.
 */
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Generates a total of 20 multiple-choice quiz questions in a single, reliable call.
 */
export async function generateQuiz() {
    const { userId } = await auth();
    if (!userId) throw new Error("Unauthorized");

    const user = await db.user.findUnique({
        where: { clerkUserId: userId },
        select: {
            industry: true,
            skills: true,
        },
    });

    if (!user) throw new Error("User not found");

    // 🎯 Set the total number of questions to 20
    const questionsToGenerate = 20; 

    const prompt = `
        Generate ${questionsToGenerate} technical interview questions for a ${
            user.industry
        } professional${
        user.skills?.length ? ` with expertise in ${user.skills.join(", ")}` : ""
        }.
        
        Each question should be multiple choice with 4 options.
        
        Return the response in this JSON format ONLY, no additional text or markdown fences (like \`\`\`json):
        {
          "questions": [
            {
              "question": "string",
              "options": ["string", "string", "string", "string"],
              "correctAnswer": "string",
              "explanation": "string" // Explanation included
            }
          ]
        }
    `;

    const MAX_RETRIES = 3;
    let attempts = 0;

    while (attempts < MAX_RETRIES) {
        try {
            console.log(`Generating ${questionsToGenerate}-question quiz, Attempt ${attempts + 1}...`);
            const result = await model.generateContent(prompt);
            const response = result.response;
            const text = await response.text();

            // 1. Clean the text: remove markdown code fences (```json)
            const cleanedText = text.replace(/```(?:json)?\s*|```/g, "").trim();

            // 2. Parse the JSON
            const quiz = JSON.parse(cleanedText);

            // 3. Ensure the structure is correct and we got the expected number of questions
            if (quiz && Array.isArray(quiz.questions) && quiz.questions.length === questionsToGenerate) {
                return quiz.questions; // Success: returns all 20 questions
            } else {
                throw new Error(`Model returned invalid JSON structure or did not generate exactly ${questionsToGenerate} questions.`);
            }

        } catch (error) {
            attempts++;
            console.error(`Error generating quiz (Attempt ${attempts}):`, error);

            // Check if the error is a transient 503/UNAVAILABLE error
            const isRetryableError = error.message.includes('[503 Service Unavailable]') || error.message.includes('UNAVAILABLE');
            
            if (isRetryableError && attempts < MAX_RETRIES) {
                // Exponential backoff
                const delayTime = Math.pow(2, attempts) * 5000; 
                console.log(`Model overloaded. Retrying in ${delayTime / 1000} seconds...`);
                await delay(delayTime);
            } else {
                throw new Error("Failed to generate quiz questions after exhausting all retries.");
            }
        }
    }
    
    throw new Error("Failed to generate quiz questions after exhausting all retries.");
}


// --- saveQuizResult function ---

export async function saveQuizResult(questions, answers, score) {
    const { userId } = await auth();
    if (!userId) throw new Error("Unauthorized");

    const user = await db.user.findUnique({
        where: { clerkUserId: userId },
    });

    if (!user) throw new Error("User not found");

    const questionResults = questions.map((q, index) => ({
        question: q.question,
        answer: q.correctAnswer,
        userAnswer: answers[index],
        isCorrect: q.correctAnswer === answers[index],
        explanation: q.explanation, 
    }));

    // Get wrong answers
    const wrongAnswers = questionResults.filter((q) => !q.isCorrect);
    
    // Only generate improvement tips if there are wrong answers
    let improvementTip = null;
    if (wrongAnswers.length > 0) {
        const wrongQuestionsText = wrongAnswers
            .map(
                (q) =>
                    `Question: "${q.question}"\nCorrect Answer: "${q.answer}"\nUser Answer: "${q.userAnswer}"`
            )
            .join("\n\n");

        const improvementPrompt = `
            The user got the following ${user.industry} technical interview questions wrong:
            ${wrongQuestionsText}
            Based on these mistakes, provide a concise, specific improvement tip.
            Focus on the knowledge gaps revealed by these wrong answers.
            Keep the response under 2 sentences and make it encouraging.
            Don't explicitly mention the mistakes, instead focus on what to learn/practice.
        `;

        const TIP_MAX_RETRIES = 3;
        let tipAttempts = 0;

        while (tipAttempts < TIP_MAX_RETRIES) {
            try {
                const tipResult = await model.generateContent(improvementPrompt);
                improvementTip = tipResult.response.text().trim();
                console.log(improvementTip);
                break; // Break loop on success
            } catch (error) {
                tipAttempts++;
                console.error(`Error generating improvement tip (Attempt ${tipAttempts}):`, error);

                const isRetryableError = error.message.includes('[503 Service Unavailable]') || error.message.includes('UNAVAILABLE');
                
                if (isRetryableError && tipAttempts < TIP_MAX_RETRIES) {
                    const delayTime = Math.pow(2, tipAttempts) * 3000; 
                    console.log(`Model overloaded for tip. Retrying in ${delayTime / 1000} seconds...`);
                    await delay(delayTime);
                } else {
                    break; // Continue without improvement tip if generation fails permanently
                }
            }
        }
    }

    try {
        const assessment = await db.assessment.create({
            data: {
                userId: user.id,
                quizScore: score,
                questions: questionResults,
                category: "Technical",
                improvementTip,
            },
        });

        return assessment;
    } catch (error) {
        console.error("Error saving quiz result:", error);
        throw new Error("Failed to save quiz result");
    }
}

// --- getAssessments function ---

export async function getAssessments() {
    const { userId } = await auth();
    if (!userId) throw new Error("Unauthorized");

    const user = await db.user.findUnique({
        where: { clerkUserId: userId },
    });

    if (!user) throw new Error("User not found");

    try {
        const assessments = await db.assessment.findMany({
            where: {
                userId: user.id,
            },
            orderBy: {
                createdAt: "asc",
            },
        });

        return assessments;
    } catch (error) {
        console.error("Error fetching assessments:", error);
        throw new Error("Failed to fetch assessments");
    }
}