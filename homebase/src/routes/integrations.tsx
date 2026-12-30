// /integrations: "Use with AI". Everything here ends at the clipboard or a
// download, and the person decides where it goes from there. Two uses:
//   1. Context: an assistant reads your values, goals and current plans before
//      helping with something else.
//   2. Reflection: an assistant reads your entries and talks about them.
// Each has one route for tools that can read the folder and one for chat sites.

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { rememberAiNote } from "../components/AiNote";
import { savedHomebaseFolderName } from "../lib/fs";
import { gatherContext } from "../lib/reflect/context";
import { gatherDigest } from "../lib/reflect/digest";
import { AI_PRIMER } from "../lib/reflect/primer";
import { buildSetupMessage, CONTEXT_SKILL } from "../lib/reflect/setup-message";

export const Route = createFileRoute("/integrations")({
  component: IntegrationsPage,
});

const COPIED_RESET_MS = 2000;

function IntegrationsPage() {
  const navigate = useNavigate();
  useEffect(rememberAiNote, []);

  return (
    <IntegrationsContent
      onBack={() => navigate({ to: "/" })}
      getSetupMessage={async () => buildSetupMessage(await savedHomebaseFolderName())}
      getContext={gatherContext}
      getDigest={gatherDigest}
    />
  );
}

interface IntegrationsContentProps {
  onBack: () => void;
  getSetupMessage: () => Promise<string>;
  getContext: () => Promise<string | null>;
  getDigest: () => Promise<string>;
}

export function IntegrationsContent({
  onBack,
  getSetupMessage,
  getContext,
  getDigest,
}: IntegrationsContentProps) {
  return (
    <main className="min-h-screen bg-white">
      <div className="mx-auto max-w-[640px] px-8 pb-24 pt-10">
        <button
          type="button"
          onClick={onBack}
          className="mb-10 inline-flex cursor-pointer items-center gap-3 border-0 bg-transparent p-0 py-1.5 font-sans text-[13px] font-semibold text-[#6B7280] hover:text-[#111]"
        >
          <span aria-hidden="true">←</span>
          Done
        </button>

        <h1 className="mb-3 font-sans text-[28px] font-semibold tracking-[-0.02em] text-[#111]">
          Use your Homebase with AI
        </h1>
        <p className="mb-10 font-sans text-[15px] leading-relaxed text-[#4B5563]">
          Everything you write here is plain markdown in your own folder, which happens to be the
          easiest possible format to hand to an AI. So you don't need anything built in. You point a
          tool you already have at your folder and ask. Nothing leaves your machine until you choose
          to share it.
        </p>

        <Section heading="Let your AI know what matters to you">
          <p className="mb-3 font-sans text-[15px] leading-relaxed text-[#4B5563]">
            Some questions have a better answer when the AI knows who's asking. When you want help
            planning your month or making a hard choice, for example, it can start from your values,
            your goals, and what you've set out to do this year, month and week. Your daily entries
            stay closed unless you ask.
          </p>
          <p className="mb-4 font-sans text-[15px] leading-relaxed text-[#4B5563]">
            If your assistant can work with files on your computer, like{" "}
            <strong className="font-semibold text-[#111]">Claude Code</strong>, paste it this
            message. It will ask where your folder is and set itself up.
          </p>
          <div className="flex flex-wrap items-start gap-x-5 gap-y-2">
            <CopyButton label="Copy setup message" getText={getSetupMessage} />
            <button
              type="button"
              onClick={downloadSkill}
              className="cursor-pointer border-0 bg-transparent p-0 py-2 font-sans text-[14px] font-medium text-[#4B5563] underline underline-offset-4 hover:text-[#111]"
            >
              Download the skill file instead
            </button>
          </div>
          <p className="mb-4 mt-6 font-sans text-[15px] leading-relaxed text-[#4B5563]">
            If you use a chat website, copy the same writing as text and paste it into the chat.
          </p>
          <CopyButton
            label="Copy my current context"
            getText={getContext}
            emptyMessage="There's nothing to copy yet. Write your values or goals first."
          />
          <p className="mt-4 font-sans text-[14px] leading-relaxed text-[#4B5563]">
            Keeping daily entries closed is an instruction to the assistant, not a lock. If it runs
            online, whatever it reads goes to the company that runs it.
          </p>
        </Section>

        <Section heading="Reflect with an AI that can read your folder">
          <p className="mb-3 font-sans text-[15px] leading-relaxed text-[#4B5563]">
            Some assistants can read a local folder directly. In{" "}
            <strong className="font-semibold text-[#111]">Claude Desktop</strong>, add the
            filesystem connector and point it at your Homebase folder. In{" "}
            <strong className="font-semibold text-[#111]">Claude Code</strong>, just open the folder
            in your terminal. Then paste the primer below so it understands your files, and ask:
          </p>
          <ul className="mb-4 ml-5 list-disc font-sans text-[15px] leading-relaxed text-[#4B5563]">
            <li>"Read my last 30 days and name a theme I haven't named myself."</li>
            <li>"Hold my recent days up against my values. Where am I drifting?"</li>
            <li>"I feel stuck. Read the last two weeks and tell me what I sound like."</li>
          </ul>
          <CopyButton label="Copy AI primer" getText={() => AI_PRIMER} />
          <p className="mt-2 font-sans text-[13px] leading-relaxed text-[#6B7280]">
            Tip: you can also save this primer as a file in your folder so any agent picks it up
            automatically. Edit it to sound like the kind of reflection you actually want.
          </p>
        </Section>

        <Section heading="Or paste a recent digest">
          <p className="mb-4 font-sans text-[15px] leading-relaxed text-[#4B5563]">
            For tools that take pasted text instead of folder access (claude.ai, ChatGPT), copy a
            digest of your last 30 days of entries plus your strategy files as one markdown block,
            then paste it into a new chat. It's assembled here in your browser and only goes to your
            clipboard.
          </p>
          <CopyButton label="Copy last 30 days" getText={getDigest} />
        </Section>

        <p
          className="mt-16 border-t pt-5 font-sans text-[13px] leading-relaxed text-[#6B7280]"
          style={{ borderColor: "#F3F4F6" }}
        >
          Homebase has no server and no account. These tools just make it easy to hand your own
          writing to an assistant of your choice. Where it goes from there is up to you.
        </p>
      </div>
    </main>
  );
}

function Section({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section className="mb-12">
      <h2 className="mb-3 font-sans text-[17px] font-semibold text-[#374151]">{heading}</h2>
      {children}
    </section>
  );
}

function downloadSkill() {
  const url = URL.createObjectURL(new Blob([CONTEXT_SKILL], { type: "text/markdown" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "SKILL.md";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

type CopyStatus = "idle" | "gathering" | "copied" | "empty" | "unreadable" | "clipboard-blocked";

function CopyButton({
  label,
  getText,
  emptyMessage,
}: {
  label: string;
  getText: () => string | null | Promise<string | null>;
  emptyMessage?: string;
}) {
  const [status, setStatus] = useState<CopyStatus>("idle");

  const copy = async () => {
    setStatus("gathering");
    let text: string | null;
    try {
      text = await getText();
    } catch {
      setStatus("unreadable");
      return;
    }
    if (text === null) {
      setStatus("empty");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setStatus("clipboard-blocked");
      return;
    }
    setStatus("copied");
    setTimeout(() => setStatus((now) => (now === "copied" ? "idle" : now)), COPIED_RESET_MS);
  };

  const problem = {
    empty: emptyMessage,
    unreadable: "Couldn't read your folder just now. Try again in a moment.",
    "clipboard-blocked": "Couldn't reach your clipboard. Check that your browser allows copying.",
    idle: undefined,
    gathering: undefined,
    copied: undefined,
  }[status];

  return (
    <div>
      <button
        type="button"
        onClick={copy}
        disabled={status === "gathering"}
        className="cursor-pointer rounded border border-[#D1D5DB] bg-white px-3 py-2 font-sans text-[14px] font-medium text-[#111] transition-colors hover:border-[#9CA3AF] disabled:cursor-default disabled:opacity-60"
      >
        {status === "copied" ? "Copied ✓" : status === "gathering" ? "Gathering…" : label}
      </button>
      {problem && (
        <p role="alert" className="mt-2 font-sans text-[14px] leading-relaxed text-[#B91C1C]">
          {problem}
        </p>
      )}
    </div>
  );
}
