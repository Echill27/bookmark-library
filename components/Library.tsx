"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import postsData from "@/data/posts.json";
import meta from "@/data/meta.json";
import featured from "@/data/featured.json";

type Tier = "A" | "B" | "C";
type Post = {
  no: number;
  tier: Tier;
  reason: string;
  tags: string[];
  category: string | null;
  author: string;
  date: string | null;
  lang: string;
  text: string;
  x: string | null;
  links: { label: string; url: string | null }[];
  tool: string | null;
  toolNote: string | null;
};

const posts = postsData as Post[];
const PAGE = 30;
const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL ?? "https://github.com/Echill27/bookmark-library";

const TIER_LABEL: Record<Tier, string> = { A: "필독", B: "참고", C: "패스" };
const TIER_OPTIONS: { key: Tier | "all"; label: string }[] = [
  { key: "A", label: "필독" },
  { key: "B", label: "참고" },
  { key: "C", label: "패스" },
  { key: "all", label: "전체" },
];
// 키워드 버튼 순서: 관심사(스킬·프롬프트)와 도구를 앞에 둔다.
const TAG_ORDER = [
  "스킬", "프롬프트", "Claude", "Claude Code", "ChatGPT", "Codex", "Gemini", "MCP", "에이전트", "자동화",
  "GitHub", "이미지 생성", "영상", "3D", "디자인·UI", "글쓰기", "마케팅", "블로그·SNS", "문서·PPT",
  "토큰 절약", "로컬 LLM", "취업",
];

const haystack = new Map<number, string>(
  posts.map((p) => [
    p.no,
    [p.text, p.author, p.tags.join(" "), p.links.map((l) => l.label).join(" "), p.tool ?? "", p.category ?? ""]
      .join(" ")
      .toLowerCase(),
  ]),
);

function readParams() {
  if (typeof window === "undefined") return null;
  const sp = new URLSearchParams(window.location.search);
  const t = sp.get("tier");
  return {
    tier: (t === "A" || t === "B" || t === "C" || t === "all" ? t : "A") as Tier | "all",
    tag: sp.get("tag"),
    q: sp.get("q") ?? "",
  };
}

export default function Library() {
  const [tier, setTier] = useState<Tier | "all">("A");
  const [tag, setTag] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<number | null>(null);
  const q = useDeferredValue(query.trim().toLowerCase());

  // 주소창의 ?tier=&tag=&q= 를 읽고, 바뀌면 다시 적는다. 새로고침해도 필터가 남는다.
  useEffect(() => {
    const p = readParams();
    if (!p) return;
    setTier(p.tier);
    setTag(p.tag);
    setQuery(p.q);
  }, []);
  useEffect(() => {
    const sp = new URLSearchParams();
    if (tier !== "A") sp.set("tier", tier);
    if (tag) sp.set("tag", tag);
    if (query.trim()) sp.set("q", query.trim());
    const s = sp.toString();
    window.history.replaceState(null, "", s ? `?${s}` : window.location.pathname);
  }, [tier, tag, query]);

  useEffect(() => setLimit(PAGE), [tier, tag, q]);

  const matchesQuery = (p: Post) => !q || q.split(/\s+/).every((w) => haystack.get(p.no)!.includes(w));

  const tierCounts = useMemo(() => {
    const c = { A: 0, B: 0, C: 0, all: 0 };
    for (const p of posts) {
      if (tag && !p.tags.includes(tag)) continue;
      if (!matchesQuery(p)) continue;
      c[p.tier]++;
      c.all++;
    }
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tag, q]);

  const tagCounts = useMemo(() => {
    const c = new Map<string, number>();
    for (const p of posts) {
      if (tier !== "all" && p.tier !== tier) continue;
      if (!matchesQuery(p)) continue;
      for (const t of p.tags) c.set(t, (c.get(t) ?? 0) + 1);
    }
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier, q]);

  const results = useMemo(
    () => posts.filter((p) => (tier === "all" || p.tier === tier) && (!tag || p.tags.includes(tag)) && matchesQuery(p)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tier, tag, q],
  );

  const shown = results.slice(0, limit);
  const current = results.find((p) => p.no === selected) ?? shown[0] ?? null;
  const filtered = tier !== "A" || tag || query.trim();

  return (
    <div className="min-h-[100dvh]">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 md:px-8">
          <div className="flex items-center gap-2.5">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-accent">
              <path d="M6 3h12v18l-6-4-6 4z" />
            </svg>
            <span className="text-[17px] font-bold tracking-tight">북마크 서재</span>
          </div>
          <div className="flex items-center gap-5 text-[13px] text-muted">
            <span className="font-mono">
              {meta.total.toLocaleString()}개 · {meta.updated} 갱신
            </span>
            {REPO_URL && (
              <a href={REPO_URL} className="hidden min-h-11 items-center font-medium text-ink hover:text-accent sm:inline-flex">
                저장소
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] px-4 pb-20 pt-10 md:px-8 md:pt-12">
        <section className="mb-8 flex flex-col gap-6">
          <h1 className="max-w-[760px] text-3xl font-bold leading-tight tracking-tight md:text-[40px]">
            AI 스킬과 프롬프트, 읽을 것만 골라 둔 북마크
          </h1>
          <p className="max-w-[62ch] text-base leading-relaxed text-muted">
            X에 저장한 글을 필독, 참고, 패스로 나눴습니다. 키워드를 누르거나 검색해서 찾아 읽으세요.
          </p>

          {featured.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {featured.map((f) => (
                <a
                  key={f.url}
                  href={f.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex min-h-[72px] flex-[1_1_420px] items-center justify-between gap-4 rounded-xl border border-accent/40 bg-accent-soft px-5 py-4 transition-colors hover:border-accent active:translate-y-px md:max-w-[640px]"
                >
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-base font-bold text-accent-soft-ink">
                      {f.title} <span className="text-[13px] font-medium opacity-75">· {f.source}</span>
                    </span>
                    <span className="text-sm leading-relaxed text-accent-soft-ink/85">
                      {f.desc}
                    </span>
                  </span>
                  <span className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink">
                    열기
                    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                      <path d="M7 17 17 7M8 7h9v9" />
                    </svg>
                  </span>
                </a>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-stretch gap-3">
            <label className="flex min-h-[52px] flex-[999_1_420px] items-center gap-2.5 rounded-xl border border-line-strong bg-surface px-4 focus-within:border-accent">
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="shrink-0 text-muted">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <span className="sr-only">북마크 검색</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="스킬 이름, 작성자, 내용으로 검색"
                className="min-h-12 w-full bg-transparent text-base text-ink outline-none placeholder:text-muted"
              />
            </label>
            <div role="group" aria-label="등급" className="flex flex-[1_1_360px] gap-1 rounded-xl bg-sunken p-1">
              {TIER_OPTIONS.map((o) => {
                const on = tier === o.key;
                return (
                  <button
                    key={o.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setTier(o.key)}
                    className={`min-h-11 flex-1 rounded-[9px] text-sm font-semibold transition-colors active:translate-y-px ${
                      on ? "bg-surface text-ink shadow-[0_1px_2px_rgba(22,24,27,0.08)]" : "text-ink-2 hover:text-ink"
                    }`}
                  >
                    {o.label} <span className="font-mono text-xs opacity-80">{tierCounts[o.key]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="키워드">
            {TAG_ORDER.map((t) => {
              const on = tag === t;
              const n = tagCounts.get(t) ?? 0;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTag(on ? null : t)}
                  disabled={!on && n === 0}
                  className={`min-h-9 rounded-full border px-3.5 text-[13px] font-medium transition-colors active:translate-y-px disabled:opacity-40 ${
                    on ? "border-ink bg-ink text-bg" : "border-line-strong bg-surface text-ink hover:border-ink-2"
                  }`}
                >
                  {t} <span className="font-mono text-[11px] opacity-75">{n}</span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="flex flex-wrap items-start gap-8">
          <section aria-label="검색 결과" className="min-w-0 flex-[999_1_560px]">
            <div className="flex items-baseline justify-between border-b border-line pb-3 text-[13px] text-muted">
              <span>
                {tag ? `${tag} · ` : ""}
                {results.length.toLocaleString()}개
              </span>
              {filtered ? (
                <button
                  type="button"
                  onClick={() => {
                    setTier("A");
                    setTag(null);
                    setQuery("");
                  }}
                  className="min-h-8 font-medium text-accent hover:underline"
                >
                  처음 화면으로
                </button>
              ) : (
                <span>최신 저장순</span>
              )}
            </div>

            {results.length === 0 && (
              <div className="py-14 text-center text-[15px] leading-relaxed text-muted">
                조건에 맞는 글이 없습니다.
                <br />
                키워드를 하나 해제하거나 등급을 전체로 바꿔 보세요.
              </div>
            )}

            <ul>
              {shown.map((p) => {
                const on = current?.no === p.no;
                return (
                  <li key={p.no} className="border-b border-line">
                    <button
                      type="button"
                      onClick={() => setSelected(p.no)}
                      aria-expanded={on}
                      className={`block w-full px-4 py-[18px] text-left transition-colors ${
                        on ? "bg-surface shadow-[inset_3px_0_0_var(--accent)]" : "hover:bg-surface/60"
                      }`}
                    >
                      <div className="mb-2 flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-xs text-muted">#{String(p.no).padStart(4, "0")}</span>
                        <TierBadge tier={p.tier} />
                        {p.tool && <span className="text-xs font-medium text-accent">{p.tool}</span>}
                      </div>
                      <p className="line-clamp-2 text-[15px] font-medium leading-relaxed">{p.text}</p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
                        <span>
                          {p.author} · {p.date ?? "날짜 없음"} · {p.lang}
                        </span>
                        {p.tags.length > 0 && <span className="text-ink-2">{p.tags.join("  ")}</span>}
                      </div>
                    </button>
                    {on && (
                      <div className="border-t border-line bg-surface px-4 py-5 lg:hidden">
                        <Detail post={p} compact />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            {results.length > limit && (
              <div className="flex justify-center pt-5">
                <button
                  type="button"
                  onClick={() => setLimit((n) => n + PAGE)}
                  className="min-h-11 rounded-xl border border-line-strong bg-surface px-5 text-sm font-medium transition-colors hover:border-ink-2 active:translate-y-px"
                >
                  더 보기 <span className="font-mono text-xs text-muted">{results.length - limit}</span>
                </button>
              </div>
            )}
          </section>

          {current && (
            <aside
              aria-label="선택한 글"
              className="sticky top-6 hidden max-h-[calc(100dvh-48px)] min-w-0 flex-[1_1_380px] overflow-y-auto rounded-2xl border border-line bg-surface p-7 lg:block"
            >
              <Detail post={current} />
            </aside>
          )}
        </div>
      </main>
    </div>
  );
}

function TierBadge({ tier }: { tier: Tier }) {
  return tier === "A" ? (
    <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-ink">필독</span>
  ) : (
    <span className="rounded-full border border-line-strong px-2 py-px text-xs font-semibold text-ink-2">{TIER_LABEL[tier]}</span>
  );
}

function Detail({ post, compact = false }: { post: Post; compact?: boolean }) {
  return (
    <div className="flex flex-col gap-5">
      {!compact && (
        <>
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[13px] text-muted">#{String(post.no).padStart(4, "0")}</span>
            <TierBadge tier={post.tier} />
          </div>
          <p className="text-lg font-medium leading-[1.65]">{post.text}</p>
          <div className="text-[13px] text-muted">
            {post.author} · {post.date ?? "날짜 없음"} · 원문 {post.lang}
          </div>
        </>
      )}
      {!compact && post.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {post.tags.map((t) => (
            <span key={t} className="rounded-full bg-chip px-2.5 py-1 text-xs text-ink-2">
              {t}
            </span>
          ))}
        </div>
      )}
      {post.tool && (
        <div className="flex flex-col gap-1.5 rounded-xl bg-accent-soft px-[18px] py-4">
          <span className="text-[13px] font-bold text-accent-soft-ink">어디에 넣나 · {post.tool}</span>
          {post.toolNote && <span className="text-sm leading-relaxed text-accent-soft-ink">{post.toolNote}</span>}
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold">분류 이유</span>
        <span className="text-sm leading-relaxed text-ink-2">{post.reason}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {post.x && (
          <a
            href={post.x}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center rounded-xl bg-accent px-[18px] text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90 active:translate-y-px"
          >
            X 원문 열기
          </a>
        )}
        {post.links
          .filter((l) => l.url)
          .map((l) => (
            <a
              key={l.url}
              href={l.url!}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 max-w-full items-center truncate rounded-xl border border-line-strong px-4 font-mono text-[13px] text-ink transition-colors hover:border-ink-2"
            >
              <span className="truncate">{l.label}</span>
            </a>
          ))}
      </div>
    </div>
  );
}
