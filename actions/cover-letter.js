"use server";

import { db } from "@/lib/prisma";
import { auth } from "@clerk/nextjs/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// ✅ UPGRADE: Using gemini-2.5-pro for better adherence to complex formatting rules (like professional letterhead).
const model = genAI.getGenerativeModel({ model: "gemini-2.5-pro" });

/**
 * Helper function to wait for a specified number of milliseconds.
 */
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export async function generateCoverLetter(data) {
    const { userId } = await auth();
    if (!userId) throw new Error("Unauthorized");

    const user = await db.user.findUnique({
        where: { clerkUserId: userId },
    });

    if (!user) throw new Error("User not found");

    // --- Retrieve required data. Add placeholders for contact info not stored in `user` ---
    // NOTE: If you store email/phone on the user object, replace the placeholders here.
    const candidateName = user.name || "Candidate Name";
    const candidateEmail = "[Your Email Address]";
    const candidatePhone = "[Your Phone Number]";
    const candidateLinkedIn = "[Your LinkedIn Profile URL]";
    const companyAddress = "[Company Address, City, State ZIP]";
    const currentDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    // --- Explicitly construct the professional prompt ---
    const prompt = `
        You are an expert career coach drafting a professional cover letter.
        Generate a comprehensive cover letter for a ${data.jobTitle} position at ${data.companyName}.
        
        The output MUST strictly follow the exact professional format below.
        Use **explicit, multiple line breaks** to ensure proper separation between address blocks, salutation, paragraphs, and the signature.
        
        --- FINAL LETTER STRUCTURE ---
        
        ${candidateName}
        ${candidatePhone}
        ${candidateEmail}
        ${candidateLinkedIn}

        ${currentDate}
        
        Hiring Manager
        ${data.companyName}
        ${companyAddress}
        
        Dear Hiring Manager,
        
        [BODY OF LETTER: 3-4 paragraphs, max 400 words]
        
        Sincerely,
        
        ${candidateName}
        
        --- CANDIDATE DETAILS FOR CONTENT GENERATION ---
        - Industry: ${user.industry}
        - Years of Experience: ${user.experience}
        - Skills: ${user.skills?.join(", ")}
        - Professional Background: ${user.bio}
        
        **JOB DESCRIPTION:**
        ${data.jobDescription}
        
        **CONTENT REQUIREMENTS:**
        1. The body must concisely highlight relevant skills and experience based on the Job Description.
        2. Show enthusiasm and understanding of the company's needs.
        3. Include specific examples of past achievements if possible, based on the bio.
        4. **Do NOT** include any introductory or concluding text outside of the letter format (e.g., no "Here is the letter:").
    `;

    const MAX_RETRIES = 3;
    let attempts = 0;

    while (attempts < MAX_RETRIES) {
        try {
            console.log(`Generating cover letter, Attempt ${attempts + 1}...`);
            const result = await model.generateContent(prompt);
            // The output is plain text, not Markdown, since we are relying on explicit line breaks.
            const content = result.response.text().trim();

            const coverLetter = await db.coverLetter.create({
                data: {
                    content,
                    jobDescription: data.jobDescription,
                    companyName: data.companyName,
                    jobTitle: data.jobTitle,
                    status: "completed",
                    userId: user.id,
                },
            });

            return coverLetter; // Success!

        } catch (error) {
            attempts++;
            console.error("Error generating cover letter:", error.message);

            const isRetryableError = error.message.includes('[503 Service Unavailable]') || error.message.includes('UNAVAILABLE');

            if (isRetryableError && attempts < MAX_RETRIES) {
                const delayTime = Math.pow(2, attempts) * 3000;
                console.warn(`Server overloaded. Retrying in ${delayTime / 1000}s...`);
                await delay(delayTime);
            } else {
                throw new Error("Failed to generate cover letter after multiple attempts.");
            }
        }
    }
}

export async function getCoverLetters() {
    const { userId } = await auth();
    if (!userId) throw new Error("Unauthorized");

    const user = await db.user.findUnique({
        where: { clerkUserId: userId },
    });

    if (!user) throw new Error("User not found");

    return await db.coverLetter.findMany({
        where: {
            userId: user.id,
        },
        orderBy: {
            createdAt: "desc",
        },
    });
}

export async function getCoverLetter(id) {
    const { userId } = await auth();
    if (!userId) throw new Error("Unauthorized");

    const user = await db.user.findUnique({
        where: { clerkUserId: userId },
    });

    if (!user) throw new Error("User not found");

    return await db.coverLetter.findUnique({
        where: {
            id,
            userId: user.id,
        },
    });
}

export async function deleteCoverLetter(id) {
    const { userId } = await auth();
    if (!userId) throw new Error("Unauthorized");

    const user = await db.user.findUnique({
        where: { clerkUserId: userId },
    });

    if (!user) throw new Error("User not found");

    return await db.coverLetter.delete({
        where: {
            id,
            userId: user.id,
        },
    });
}
