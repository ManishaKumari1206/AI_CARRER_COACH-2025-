// "use server";

// import { db } from "@/lib/prisma";
// import { auth } from "@clerk/nextjs/server";
// import { GoogleGenerativeAI } from "@google/generative-ai";

// const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
// const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

// export const generateAIInsights = async (industry) => {
//   const prompt = `
//           Analyze the current state of the ${industry} industry and provide insights in ONLY the following JSON format without any additional notes or explanations:
//           {
//             "salaryRanges": [
//               { "role": "string", "min": number, "max": number, "median": number, "location": "string" }
//             ],
//             "growthRate": number,
//             "demandLevel": "High" | "Medium" | "Low",
//             "topSkills": ["skill1", "skill2"],
//             "marketOutlook": "Positive" | "Neutral" | "Negative",
//             "keyTrends": ["trend1", "trend2"],
//             "recommendedSkills": ["skill1", "skill2"]
//           }
          
//           IMPORTANT: Return ONLY the JSON. No additional text, notes, or markdown formatting.
//           Include at least 5 common roles for salary ranges.
//           Growth rate should be a percentage.
//           Include at least 5 skills and trends.
//         `;

//   const result = await model.generateContent(prompt);
//   const response = result.response;
//   const text = response.text();
//   const cleanedText = text.replace(/```(?:json)?\n?/g, "").trim();

//   return JSON.parse(cleanedText);
// };

// export async function getIndustryInsights() {
//   const { userId } = await auth();
//   if (!userId) throw new Error("Unauthorized");

//   const user = await db.user.findUnique({
//     where: { clerkUserId: userId },
//     include: {
//       industryInsight: true,
//     },
//   });

//   if (!user) throw new Error("User not found");

//   // If no insights exist, generate them
//   if (!user.industryInsight) {
//     const insights = await generateAIInsights(user.industry);

//     const industryInsight = await db.industryInsight.create({
//       data: {
//         industry: user.industry,
//         ...insights,
//         nextUpdate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
//       },
//     });

//     return industryInsight;
//   }

//   return user.industryInsight;
// }

import { db as prisma } from "@/lib/prisma"; 
import { auth } from "@clerk/nextjs/server"; // Using direct import from Clerk for server components

// Global variables (MUST be used)
const apiKey = ""; 
const MODEL_NAME = "gemini-2.5-flash-preview-09-2025";
const API_URL_BASE = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${apiKey}`;

// --- Core Helper Functions (Required for Robustness) ---

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Executes a fetch request with exponential backoff for resilience.
 * @param {string} url - The API URL.
 * @param {object} options - Fetch options.
 * @param {number} retries - Number of retries remaining.
 * @returns {Promise<Response>} The fetch response.
 */
async function fetchWithBackoff(url, options, retries = 5) {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url, options);
            if (response.status !== 429) { // Not a rate limit error
                return response;
            }
        } catch (error) {
            // Handle network errors, etc.
            if (i === retries - 1) throw error; // Re-throw on last attempt
        }
        
        const delay = Math.pow(2, i) * 1000 + Math.random() * 1000;
        console.warn(`Rate limit or error encountered. Retrying in ${delay / 1000}s...`);
        await sleep(delay);
    }
    throw new Error("API request failed after multiple retries.");
}


// --- LLM GENERATION FUNCTION (NOW HIGHLY PERSONALIZED) ---

/**
 * Generates structured AI insights based on ALL user data.
 * @param {object} userData - Full user profile data (clerkUserId, industry, role, skills, experience).
 * @returns {Promise<string>} The generated, structured JSON string of insights.
 */
async function generateAndSaveAIInsights(userData) {
    console.log(`Generating personalized AI insights for user ${userData.clerkUserId} in ${userData.industry}...`);

    const userPrompt = `Generate a set of comprehensive career insights for a user with the following profile. The output MUST be a JSON array of objects.

    **User Profile:**
    - **Industry:** ${userData.industry}
    - **Current/Target Role:** ${userData.currentRole}
    - **Years of Experience:** ${userData.experience}
    - **Existing Skills:** ${userData.skills.join(', ')}

    The insights should cover three distinct areas, tailoring the content specifically to the user's existing skills and experience to identify gaps and suggest next steps:
    1. **Key Industry Trends:** Current or emerging trends in this specific sector.
    2. **Essential Skills Gaps:** Specific technical or soft skills that are highly valued in this role/industry and that the user is **currently missing**. (Use the Existing Skills list to determine the gap).
    3. **Actionable Career Advice:** Concrete, short-term steps the user can take right now, based on their experience level, to advance their career in this field.

    The tone should be professional, concise, and highly data-driven. Limit the content of each item to 3-5 sentences maximum.
    `;
    
    // Define the exact structure we expect from the LLM
    const responseSchema = {
        type: "ARRAY",
        items: {
            type: "OBJECT",
            properties: {
                "title": { "type": "STRING", "description": "A concise title for the insight (e.g., 'Rise of GenAI', 'Need for Cloud Security', 'Networking Strategy')." },
                "content": { "type": "STRING", "description": "The detailed content of the insight, max 5 sentences." }
            },
            required: ["title", "content"]
        }
    };
    
    const payload = {
        contents: [{ parts: [{ text: userPrompt }] }],
        tools: [{ "google_search": {} }], // Use Google Search for up-to-date information
        systemInstruction: {
            parts: [{ text: "You are a world-class, data-driven career coach. Your task is to analyze the user's profile against current market needs and provide three distinct, structured career insights (trend, skill gap, advice) in JSON format. Do not include any text outside the JSON block." }]
        },
        generationConfig: {
            responseMimeType: "application/json",
            responseSchema: responseSchema
        }
    };

    try {
        const response = await fetchWithBackoff(API_URL_BASE, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const result = await response.json();
        const jsonText = result.candidates?.[0]?.content?.parts?.[0]?.text;
        
        if (!jsonText) {
            console.error("Gemini API returned no text content.", JSON.stringify(result));
            throw new Error("Failed to get structured content from AI.");
        }
        
        let parsedInsights;
        try {
            parsedInsights = JSON.parse(jsonText);
        } catch (e) {
            console.error("Failed to parse JSON from AI response:", jsonText);
            throw new Error("AI response was not valid JSON.");
        }

        // Save the successful, *raw JSON string* to the database
        const updatedUser = await prisma.user.update({
            where: { clerkUserId: userData.clerkUserId }, // <-- FIXED: Using clerkUserId
            data: {
                industryInsight: jsonText,
                lastRefresh: new Date(),
                industry: userData.industry, 
                currentRole: userData.currentRole,
            },
        });
        
        console.log("Successfully generated and saved structured, personalized insights.");
        return jsonText; 

    } catch (e) {
        console.error(`Error generating and saving AI insights for ${userData.clerkUserId}:`, e);
        // Fallback: Save a placeholder indicating failure
        await prisma.user.update({
             where: { clerkUserId: userData.clerkUserId }, // <-- FIXED: Using clerkUserId
             data: {
                 industryInsight: JSON.stringify([
                     { title: "Error", content: "Failed to generate AI insights. Please try again later or verify your profile data." }
                 ]),
                 lastRefresh: new Date(), 
             }
        });
        throw e;
    }
}


// --- EXPORTED ACTION FUNCTION (UPDATED TO FETCH ALL USER DATA) ---

/**
 * Server action to fetch industry insights, regenerating them if stale or missing/changed.
 */
export async function getIndustryInsights() {
    // 1. Get Authentication Context
    const { userId } = auth();
    if (!userId) {
        console.log("getIndustryInsights called without authenticated userId.");
        return null;
    }

    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

    try {
        // 2. Fetch current user data from the database, including skills and experience
        let user = await prisma.user.findUnique({
            where: { clerkUserId: userId }, // <-- FIXED: Using clerkUserId
            select: { 
                clerkUserId: true, 
                lastRefresh: true, 
                industryInsight: true, 
                industry: true, 
                currentRole: true,
                skills: true,       
                experience: true,   
            },
        });

        if (!user) {
             // If user doesn't exist, this implies a registration flow issue.
             return null;
        }

        const now = new Date();
        const lastRefreshTime = user.lastRefresh ? user.lastRefresh.getTime() : 0;
        const isStale = (now.getTime() - lastRefreshTime) > SEVEN_DAYS_MS;
        const isMissingData = !user.industryInsight || user.industryInsight === '[]';
        
        let insightsString = user.industryInsight;

        // 3. Determine if regeneration is necessary
        if (isStale || isMissingData) {
            console.log(`Regenerating insights: Stale=${isStale}, Missing=${isMissingData}`);
            
            // Generate and save the new, structured JSON string using full user data
            insightsString = await generateAndSaveAIInsights(user);
            
        } else {
            console.log("Using cached personalized AI insights.");
        }

        // 4. Return the parsed object
        try {
            const insights = JSON.parse(insightsString);
            return {
                industryInsight: insights,
                industry: user.industry,
                currentRole: user.currentRole,
            };
        } catch (parseError) {
            console.error("Failed to parse cached insight string:", insightsString, parseError);
            // If cached data is corrupted, return an error message
            return {
                industryInsight: [{ title: "Data Corrupted", content: "Cached insights could not be read. Please try resubmitting your profile." }],
                industry: user.industry,
                currentRole: user.currentRole,
            };
        }

    } catch (error) {
        console.error("General error in getIndustryInsights:", error);
        return {
            industryInsight: [{ title: "System Error", content: "An error occurred fetching or generating insights. Check server logs." }],
            industry: user?.industry || 'Unknown',
            currentRole: user?.currentRole || 'Unknown',
        };
    }
}





