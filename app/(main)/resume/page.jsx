// import { getResume } from "@/actions/resume";
// import ResumeBuilder from "./_components/resume-builder";

// export default async function ResumePage() {
//   const resume = await getResume();

//   return (
//     <div className="container mx-auto py-6">
//       <ResumeBuilder initialContent={resume?.content} />
//     </div>
//   );
// }


// This is a Server Component page in Next.js

// Mocking the data action for demonstration in a single-file environment.
// In a real Next.js app, this would be an actual Server Action or data fetching function.
const getResume = async () => {
  // In a real application, this would fetch the user's saved resume content from a database.
  // For this mock, we return some initial content.
  await new Promise(resolve => setTimeout(resolve, 50)); // Simulate a small network delay
  return { 
    content: "## Initial Resume Content\n\n- Welcome to the collaborative resume builder!\n- Use the 'Form' tab to edit structured data.\n- Use the 'Markdown' tab to fine-tune the output." 
  };
};

// IMPORTANT FIX: We now use a NAMED import matching the NAMED export in the client component.
// The file is located at ./_components/resume-builder.jsx
import { ResumeBuilder } from "./_components/resume-builder"; 

/**
 * Renders the main Resume Page.
 * This is an async Server Component, allowing it to fetch data before rendering.
 */
export default async function ResumePage() {
  // 1. Fetch initial data on the server
  const resume = await getResume();

  // 2. Pass the initial data to the Client Component
  return (
    <div className="container mx-auto py-6">
      <ResumeBuilder initialContent={resume?.content} />
    </div>
  );
}
