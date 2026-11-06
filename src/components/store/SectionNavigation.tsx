"use client";

import { useState, useEffect } from "react";
import { Menu as MenuIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface Section {
  id: string;
  name: string;
}

interface SectionNavigationProps {
  sections: Section[];
}

export function SectionNavigation({ sections }: SectionNavigationProps) {
  const [activeSection, setActiveSection] = useState<string>(sections[0]?.id || "");
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 100);

      // Determine which section is currently in view
      const sectionElements = sections.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
      const scrollPosition = window.scrollY + 150;

      for (const element of sectionElements) {
        if (element.offsetTop <= scrollPosition && element.offsetTop + element.offsetHeight > scrollPosition) {
          setActiveSection(element.id);
          break;
        }
      }
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [sections]);

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      const offset = 80; // Account for sticky header
      const elementPosition = element.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({
        top: elementPosition,
        behavior: "smooth",
      });
    }
  };

  if (sections.length <= 1) return null;

  return (
    <div
      className={cn(
        "sticky top-16 z-40 border-b border-edge bg-surface2/95 backdrop-blur-xl transition-all",
        isScrolled ? "shadow-sm" : ""
      )}
    >
      <div className="mx-auto max-w-6xl px-4">
        <div className="no-scrollbar -mx-4 flex items-center gap-0.5 overflow-x-auto px-4 py-3">
          <MenuIcon className="mr-2 h-4 w-4 shrink-0 text-quiet" />
          {sections.map((section) => (
            <button
              key={section.id}
              onClick={() => scrollToSection(section.id)}
              className={cn(
                "tap shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition",
                activeSection === section.id
                  ? "bg-ink text-white"
                  : "text-body/60 hover:bg-mist/60 hover:text-body"
              )}
            >
              {section.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
