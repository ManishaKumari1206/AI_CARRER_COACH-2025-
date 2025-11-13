// // import { db } from "@/lib/prisma";
// // import { inngest } from "./client";
// // import { GoogleGenerativeAI } from "@google/generative-ai";

// // const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
// // const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

// // export const generateIndustryInsights = inngest.createFunction(
// //   { name: "Generate Industry Insights" },
// //   { cron: "0 0 * * 0" }, // Run every Sunday at midnight
// //   async ({ event, step }) => {
// //     const industries = await step.run("Fetch industries", async () => {
// //       return await db.industryInsight.findMany({
// //         select: { industry: true },
// //       });
// //     });

// //     for (const { industry } of industries) {
// //       const prompt = `
// //           Analyze the current state of the ${industry} industry and provide insights in ONLY the following JSON format without any additional notes or explanations:
// //           {
// //             "salaryRanges": [
// //               { "role": "string", "min": number, "max": number, "median": number, "location": "string" }
// //             ],
// //             "growthRate": number,
// //             "demandLevel": "High" | "Medium" | "Low",
// //             "topSkills": ["skill1", "skill2"],
// //             "marketOutlook": "Positive" | "Neutral" | "Negative",
// //             "keyTrends": ["trend1", "trend2"],
// //             "recommendedSkills": ["skill1", "skill2"]
// //           }
          
// //           IMPORTANT: Return ONLY the JSON. No additional text, notes, or markdown formatting.
// //           Include at least 5 common roles for salary ranges.
// //           Growth rate should be a percentage.
// //           Include at least 5 skills and trends.
// //         `;

// //       const res = await step.ai.wrap(
// //         "gemini",
// //         async (p) => {
// //           return await model.generateContent(p);
// //         },
// //         prompt
// //       );

// //       const text = res.response.candidates[0].content.parts[0].text || "";
// //       const cleanedText = text.replace(/```(?:json)?\n?/g, "").trim();

// //       const insights = JSON.parse(cleanedText);

// //       await step.run(`Update ${industry} insights`, async () => {
// //         await db.industryInsight.update({
// //           where: { industry },
// //           data: {
// //             ...insights,
// //             lastUpdated: new Date(),
// //             nextUpdate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
// //           },
// //         });
// //       });
// //     }
// //   }
// // );

// import { db } from './client';

// // The maximum number of retries for the API call
// const MAX_RETRIES = 3;
// const MODEL_NAME = "gemini-2.5-flash-preview-09-2025";
// const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent`;

// // ⚠️ IMPORTANT: Set the GEMINI_API_KEY environment variable 
// // in your hosting environment (e.g., Vercel, .env file)
// const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// // --- JSON SCHEMA DEFINITION ---
// // This schema strictly enforces the output structure needed for your Prisma model
// const INSIGHT_SCHEMA = {
//     type: "OBJECT",
//     properties: {
//         industry: { type: "STRING" },
//         salaryRanges: {
//             type: "ARRAY",
//             items: {
//                 type: "OBJECT",
//                 properties: {
//                     role: { type: "STRING" },
//                     min: { type: "NUMBER" },
//                     max: { type: "NUMBER" },
//                     median: { type: "NUMBER" },
//                     location: { type: "STRING" },
//                 },
//                 required: ["role", "min", "max", "median", "location"]
//             }
//         },
//         growthRate: { type: "NUMBER" },
//         demandLevel: { type: "STRING" },
//         topSkills: { type: "ARRAY", items: { type: "STRING" } },
//         marketOutlook: { type: "STRING" },
//         keyTrends: { type: "ARRAY", items: { type: "STRING" } },
//         recommendedSkills: { type: "ARRAY", items: { type: "STRING" } },
//     },
//     required: [
//         "industry", "salaryRanges", "growthRate", "demandLevel", "topSkills", 
//         "marketOutlook", "keyTrends", "recommendedSkills"
//     ]
// };

// /**
//  * Helper to call the Gemini API with structured output and retries.
//  * @param {string} prompt - The user prompt/query.
//  * @returns {Promise<string>} The raw JSON string response from the model.
//  */
// async function callGeminiAPI(prompt) {
//     if (!GEMINI_API_KEY) {
//         throw new Error("GEMINI_API_KEY is not set. Cannot call Gemini API.");
//     }
    
//     const payload = {
//         contents: [{ parts: [{ text: prompt }] }],
//         tools: [{ google_search: {} }], // Use search grounding for up-to-date data
//         generationConfig: {
//             responseMimeType: "application/json",
//             responseSchema: INSIGHT_SCHEMA,
//             temperature: 0.1, // Keep creative low for data generation
//         },
//     };

//     const urlWithKey = `${API_URL}?key=${GEMINI_API_KEY}`;

//     for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
//         try {
//             const response = await fetch(urlWithKey, {
//                 method: 'POST',
//                 headers: { 'Content-Type': 'application/json' },
//                 body: JSON.stringify(payload)
//             });

//             if (!response.ok) {
//                 // If status is 429 (Rate Limit), trigger a retry
//                 if (response.status === 429 && attempt < MAX_RETRIES - 1) {
//                     throw new Error('Rate limit exceeded. Retrying...');
//                 }
//                 const errorBody = await response.text();
//                 throw new Error(`API call failed with status ${response.status}: ${errorBody}`);
//             }

//             const result = await response.json();
            
//             const jsonText = result.candidates?.[0]?.content?.parts?.[0]?.text;
            
//             if (!jsonText) {
//                 throw new Error("Gemini response was empty or missing required text part.");
//             }

//             return jsonText; // Success, return the raw JSON string

//         } catch (error) {
//             console.warn(`Attempt ${attempt + 1} failed: ${error.message}`);
//             if (attempt === MAX_RETRIES - 1) {
//                 throw new Error(`Gemini API call failed after ${MAX_RETRIES} attempts.`);
//             }
            
//             // Exponential backoff: 1s, 2s, 4s delay
//             const delay = Math.pow(2, attempt) * 1000;
//             await new Promise(resolve => setTimeout(resolve, delay));
//         }
//     }
// }


// // Helper to handle cases where the model wraps the JSON in markdown fences (```json...```)
// function extractJsonFromResponse(text) {
//     const start = text.indexOf('{');
//     const end = text.lastIndexOf('}') + 1;
//     if (start !== -1 && end !== 0) {
//         return text.substring(start, end);
//     }
//     return text;
// }

// // Define the expected structure for type safety, matching your Prisma schema
// /**
//  * @typedef {object} IndustryInsightData
//  * @property {string} industry
//  * @property {Array<{ role: string, min: number, max: number, median: number, location: string }>} salaryRanges
//  * @property {number} growthRate
//  * @property {string} demandLevel
//  * @property {string[]} topSkills
//  * @property {string} marketOutlook
//  * @property {string[]} keyTrends
//  * @property {string[]} recommendedSkills
//  */

// /**
//  * Generates and updates industry insights based on the industry name.
//  * @param {string} industry - The combined industry string (e.g., "tech-software-development").
//  */
// export async function generateIndustryInsights(industry) {
//     if (!industry) {
//         console.error("Industry insight generation skipped: 'industry' is undefined.");
//         return;
//     }

//     const prompt = `Generate comprehensive, up-to-date career insights for the industry "${industry}". 
//     The response MUST be a single, valid JSON object that adheres exactly to the provided schema. 
//     Use real-world data and current trends.
//     `;

//     // 1. Call Gemini API to generate the content
//     let insights;
//     try {
//         console.log(`Generating insights for ${industry}...`);
        
//         const rawResponse = await callGeminiAPI(prompt);
        
//         // Use a robust method to extract and clean the JSON string from the response
//         let jsonText = extractJsonFromResponse(rawResponse);

//         // 🔥 CRITICAL FIX: Proactively trim to remove invisible characters (like U+00A0)
//         jsonText = jsonText.trim(); 

//         /** @type {IndustryInsightData} */
//         const parsedInsights = JSON.parse(jsonText);

//         // Basic validation
//         if (!parsedInsights || !parsedInsights.industry) {
//             throw new Error("Parsed JSON object is invalid or missing required fields.");
//         }
//         insights = parsedInsights;
        
//     } catch (e) {
//         // This catches network errors, rate limit failures, and JSON parsing issues (including U+00A0 errors)
//         console.error(`FATAL ERROR: Failed to generate and parse industry insights for ${industry}.`, e);
//         return; // Exit the function if API or parsing fails
//     }
    
//     // 2. Prepare and Upsert data into Prisma
//     try {
//         const nextUpdate = new Date();
//         nextUpdate.setDate(nextUpdate.getDate() + 7); // Schedule next update for 7 days from now

//         // Ensure the industry field matches the input
//         if (insights.industry !== industry) {
//             insights.industry = industry;
//         }

//         await db.industryInsight.upsert({
//             where: { industry },
//             update: {
//                 salaryRanges: insights.salaryRanges,
//                 growthRate: insights.growthRate,
//                 demandLevel: insights.demandLevel,
//                 topSkills: insights.topSkills,
//                 marketOutlook: insights.marketOutlook,
//                 keyTrends: insights.keyTrends,
//                 recommendedSkills: insights.recommendedSkills,
//                 nextUpdate: nextUpdate,
//             },
//             create: {
//                 industry: insights.industry,
//                 salaryRanges: insights.salaryRanges,
//                 growthRate: insights.growthRate,
//                 demandLevel: insights.demandLevel,
//                 topSkills: insights.topSkills,
//                 marketOutlook: insights.marketOutlook,
//                 keyTrends: insights.keyTrends,
//                 recommendedSkills: insights.recommendedSkills,
//                 nextUpdate: nextUpdate,
//             },
//         });
//         console.log(`Successfully updated industry insights for: ${industry}`);

//     } catch (e) {
//         console.error(`ERROR: Database upsert failed for industry ${industry}. This is likely a type or connection issue.`, e);
//     }
// }


// NOTE: I am assuming 'db' is your Prisma client instance imported elsewhere.
// NOTE: I am assuming 'client' is your Supabase client instance imported elsewhere.

// Function to generate and save industry insights, including the next update date
export async function generateIndustryInsights(event, step) {
    console.log("--- Starting generateIndustryInsights ---");
    const { industry } = event; // Assuming the industry is passed in the event payload

    if (!industry) {
        console.error("ERROR: Industry field is missing from event payload.");
        return; // Stop if we don't know the industry
    }

    // 1. Check if an insight record exists and if it's still fresh
    const existingInsight = await db.industryInsight.findUnique({
        where: { industry: industry },
    });

    const now = new Date();
    let shouldGenerateNew = true;

    if (existingInsight && existingInsight.nextUpdate) {
        // If data exists and the next update date is in the future, skip generation
        if (existingInsight.nextUpdate > now) {
            console.log(`[Insight] Data is fresh. Next update: ${existingInsight.nextUpdate.toISOString()}`);
            shouldGenerateNew = false;
        } else {
            console.log(`[Insight] Data is stale (next update was ${existingInsight.nextUpdate.toISOString()}). Generating new data.`);
        }
    } else {
        console.log(`[Insight] No existing data found for ${industry}. Generating new data.`);
    }

    if (!shouldGenerateNew) {
        return; // Exit early if data is fresh
    }

    // 2. Generate new insights (Placeholder for your actual AI call)
    // IMPORTANT: Replace the 'await step.run...' line with your actual Gemini API call
    const insights = await step.run('updateIndustryInsights', async () => {
        // Mock data or actual call that returns a JSON string or object
        // If it returns a JSON string, you must parse it below.
        
        // --- YOUR GEMINI API CALL HERE ---
        // For debugging, you can return a simple object:
        return {
             marketOutlook: 'Positive', 
             growthRate: 7.5,
             demandLevel: 'High',
             topSkills: ['Python', 'Cloud'],
             keyTrends: ['AI/ML', 'Remote Work'],
             recommendedSkills: ['Python', 'JavaScript', 'AWS', 'Docker', 'Kubernetes'],
             salaryRanges: [
                { role: 'Data Scientist', min: 90000, median: 125000, max: 160000 },
                { role: 'Software Engineer', min: 80000, median: 110000, max: 150000 }
             ]
        };
        // --- END OF GEMINI API CALL ---
    });

    // 3. Robust JSON Parsing (Critical fix)
    let parsedInsights;
    try {
        // Since we are not sure if 'insights' is a string or an object, we check and parse if needed.
        parsedInsights = (typeof insights === 'string') ? JSON.parse(insights) : insights;
        console.log("Successfully parsed/validated insights object.");
    } catch (e) {
        // THIS IS THE CRITICAL FIX for malformed AI output
        console.error(`ERROR: Failed to parse JSON from AI model for industry ${industry}. Skipping update.`, e);
        return; // Skip updating the database if the data is invalid.
    }

    // 4. Calculate next update date (7 days from now)
    const nextUpdateDate = new Date();
    nextUpdateDate.setDate(nextUpdateDate.getDate() + 7);

    // 5. Update/Upsert the database record
    try {
        await db.industryInsight.upsert({
            where: { industry: industry },
            update: {
                ...parsedInsights, // Use the successfully parsed data
                lastUpdated: now,
                nextUpdate: nextUpdateDate,
            },
            create: {
                industry: industry,
                ...parsedInsights,
                lastUpdated: now,
                nextUpdate: nextUpdateDate,
            }
        });

        console.log(`[Insight] Successfully UPSERTED data for ${industry}. Next update scheduled: ${nextUpdateDate.toISOString()}`);

    } catch (error) {
        console.error(`[Insight] ERROR during DB upsert for ${industry}:`, error);
        // This indicates a Prisma/Supabase error (schema mismatch, connection, etc.)
    }

    console.log("--- generateIndustryInsights Complete ---");
}
