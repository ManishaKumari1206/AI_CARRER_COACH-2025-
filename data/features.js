import { BrainCircuit, Briefcase, ScrollText, Zap} from "lucide-react";

export const features = [
  {
    icon: <BrainCircuit className="w-10 h-10 mb-4 text-primary" />,
    title: "AI Cover Letter Generator",
    description:
      "Changed to reflect the function of generating application documents.",
  },
  {
    icon: <Briefcase className="w-10 h-10 mb-4 text-primary" />,
    title: "Interview Preparation",
    description:
      "Practice with role-specific questions and get instant feedback to improve your performance.",
  },
  // {
  //   icon: <LineChart className="w-10 h-10 mb-4 text-primary" />,
  //   title: "Industry Insights",
  //   description:
  //     "Stay ahead with real-time industry trends, salary data, and market analysis.",
  // },
  {
    icon: <ScrollText className="w-10 h-10 mb-4 text-primary" />,
    title: "Smart Resume Creation",
    description: "Generate ATS-optimized resumes with AI assistance.",
  },
  {
   icon: <Zap className="w-8 h-8 text-primary mb-3" />,
    title: "AI Virtual Assistant",
    description: "Voice-enabled, 24/7 AI mentor for instant answers and personalized career coaching.",
  },
];
