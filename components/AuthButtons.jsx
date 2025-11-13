'use client';

// Standard Next.js Link
import Link from "next/link"; 
// Clerk Authentication components
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
// UI components (Dropdown is an alias, Button is local)
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "./ui/button"; // Assuming ./ui/button is a local path
// Lucide icons
import {
  PenBox,
  LayoutDashboard,
  FileText,
  GraduationCap,
  ChevronDown,
  StarsIcon,
} from "lucide-react";

/**
 * Client component to handle dynamic authentication UI elements (Clerk components)
 * to prevent hydration mismatches inside the Server Component Header.
 */
export default function AuthButtons() {
  return (
    <div className="flex items-center space-x-2 md:space-x-4">
      {/* 1. Dashboard Link and Growth Tools Dropdown (Signed In) */}
      <SignedIn>
        <Link href="/dashboard">
          <Button
            variant="outline"
            className="hidden md:inline-flex items-center gap-2"
          >
            <LayoutDashboard className="h-4 w-4" />
            Industry Insights
          </Button>
          <Button variant="ghost" className="md:hidden w-10 h-10 p-0">
            <LayoutDashboard className="h-4 w-4" />
          </Button>
        </Link>

        {/* Growth Tools Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button className="flex items-center gap-2">
              <StarsIcon className="h-4 w-4" />
              <span className="hidden md:block">Growth Tools</span>
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem asChild>
              <Link href="/resume" className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Build Resume
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link
                href="/ai-cover-letter"
                className="flex items-center gap-2"
              >
                <PenBox className="h-4 w-4" />
                Cover Letter
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/interview" className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4" />
                Interview Prep
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SignedIn>

      {/* 2. Signed Out Button */}
      <SignedOut>
        <SignInButton mode="modal">
          <Button variant="outline">Sign In</Button>
        </SignInButton>
      </SignedOut>

      {/* 3. User Button (The component that originally caused the error) */}
      <SignedIn>
        <UserButton
          appearance={{
            elements: {
              avatarBox: "w-10 h-10",
              userButtonPopoverCard: "shadow-xl",
              userPreviewMainIdentifier: "font-semibold",
            },
          }}
          afterSignOutUrl="/"
        />
      </SignedIn>
    </div>
  );
}
