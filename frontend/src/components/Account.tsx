"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { accountState, onAuthChange, signInWithEmail, signInWithGoogle, signOut, type AccountState } from "@/lib/auth";
import { rename, toast, useGame } from "@/lib/client";
import { Avatar, Button, Modal } from "./ui";

export function AccountButton() {
  const me = useGame((s) => s.me);
  const [open, setOpen] = useState(false);
  const [nameOpen, setNameOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [acct, setAcct] = useState<AccountState | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const load = () => accountState().then(setAcct).catch(() => setAcct(null));
    load();
    return onAuthChange(load);
  }, [me?.id]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  if (!me) return <span className="size-8 animate-pulse rounded-full bg-oxblood-700" />;

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-full border border-gold-500/30 p-0.5 text-left hover:bg-white/5 lg:pr-3"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Avatar name={me.name} size={28} />
        <span className="hidden max-w-28 truncate text-xs font-semibold text-gold-100 lg:inline">{me.name}</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-11 z-50 w-64 overflow-hidden rounded-2xl border border-gold-500/40 bg-ivory text-ink-800 shadow-lift animate-rise">
          <div className="border-b border-paper-300 bg-paper-100/70 px-4 py-3">
            <div className="font-display text-sm font-bold">{me.name}</div>
            <div className="text-xs text-ink-500">
              {acct?.signedIn ? acct.email ?? "Signed in" : "Guest: stats are kept on this device"}
            </div>
          </div>
          <MenuItem href={`/profile?id=${me.id}`} onClick={() => setOpen(false)}>
            Your profile &amp; stats
          </MenuItem>
          <MenuItem
            onClick={() => {
              setOpen(false);
              setNameOpen(true);
            }}
          >
            Change display name
          </MenuItem>
          {acct?.mode === "supabase" && !acct.signedIn && (
            <MenuItem
              onClick={() => {
                setOpen(false);
                setSignInOpen(true);
              }}
            >
              <span className="font-semibold text-garnet-700">Sign in to keep your stats</span>
            </MenuItem>
          )}
          {acct?.mode === "supabase" && acct.signedIn && (
            <MenuItem
              onClick={async () => {
                setOpen(false);
                await signOut();
              }}
            >
              Sign out
            </MenuItem>
          )}
        </div>
      )}
      <NameDialog open={nameOpen} onClose={() => setNameOpen(false)} current={me.name} />
      <SignInDialog open={signInOpen} onClose={() => setSignInOpen(false)} />
    </div>
  );
}

function MenuItem({ children, onClick, href }: { children: React.ReactNode; onClick?: () => void; href?: string }) {
  const cls = "block w-full px-4 py-2.5 text-left text-sm hover:bg-gold-100/60";
  if (href)
    return (
      <Link href={href} className={cls} onClick={onClick} role="menuitem">
        {children}
      </Link>
    );
  return (
    <button className={cls} onClick={onClick} role="menuitem">
      {children}
    </button>
  );
}

export function NameDialog({ open, onClose, current }: { open: boolean; onClose: () => void; current: string }) {
  const [name, setName] = useState(current);
  useEffect(() => setName(current), [current, open]);
  const valid = name.trim().length >= 2 && name.trim().length <= 20;
  return (
    <Modal open={open} onClose={onClose} title="Your name at the table">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          rename(name.trim());
          toast("Name updated");
          onClose();
        }}
        className="flex flex-col gap-3"
      >
        <input
          autoFocus
          value={name}
          maxLength={20}
          onChange={(e) => setName(e.target.value)}
          className="h-11 rounded-xl border border-paper-400 bg-white px-4 text-ink-900 outline-none focus:border-gold-500"
          aria-label="Display name"
        />
        <p className="text-xs text-ink-500">2 to 20 characters. Everyone in your rooms sees it.</p>
        <Button variant="gold" type="submit" disabled={!valid}>
          Save
        </Button>
      </form>
    </Modal>
  );
}

export function SignInDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  return (
    <Modal open={open} onClose={onClose} title="Keep your stats">
      <p className="mb-4 text-sm leading-relaxed text-ink-600">
        Sign in to keep your rating, wins and history across devices. Your guest record so far moves with you.
      </p>
      <Button
        variant="paper"
        size="lg"
        className="w-full"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await signInWithGoogle();
          } catch (e) {
            toast((e as Error).message, "error");
            setBusy(false);
          }
        }}
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        Continue with Google
      </Button>
      <div className="my-4 flex items-center gap-3 text-xs text-ink-500">
        <span className="h-px flex-1 bg-paper-300" /> or email <span className="h-px flex-1 bg-paper-300" />
      </div>
      {sent ? (
        <p className="rounded-xl bg-jade-500/10 p-3 text-sm text-jade-600">{sent}</p>
      ) : (
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              const r = await signInWithEmail(email.trim());
              setSent(r === "check-inbox" ? "Check your inbox to confirm the address." : "We sent you a sign-in link.");
            } catch (err) {
              toast((err as Error).message, "error");
            } finally {
              setBusy(false);
            }
          }}
        >
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-11 min-w-0 flex-1 rounded-xl border border-paper-400 bg-white px-4 text-ink-900 outline-none focus:border-gold-500"
            aria-label="Email address"
          />
          <Button variant="garnet" type="submit" disabled={busy}>
            Send link
          </Button>
        </form>
      )}
    </Modal>
  );
}
