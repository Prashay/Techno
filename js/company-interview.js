(() => {
  // ../Techno/tools/company-studio/data.ts
  var PRACTICE_FORMATS = [
    "Coding",
    "System design",
    "Low-level design",
    "AI coding",
    "SQL",
    "ML Modeling",
    "Behavioral"
  ];
  var DIFFICULTY_RANK = {
    Easy: 1,
    Medium: 2,
    Hard: 3
  };
  var textCollator = new Intl.Collator(void 0, {
    numeric: true,
    sensitivity: "base"
  });
  function normalizeText(value) {
    return value.trim().toLowerCase();
  }
  function filterQuestions(questions, criteria, progress, refTs = 0) {
    const queryNorm = normalizeText(criteria.query);
    const companyNorm = criteria.company ? normalizeText(criteria.company) : null;
    const ninetyDaysCutoff = refTs > 0 ? refTs - 90 * 86400 : 0;
    const filtered = questions.filter((q) => {
      if (companyNorm !== null) {
        const hasCompany = q.c.some((name) => normalizeText(name) === companyNorm);
        if (!hasCompany) return false;
      }
      if (criteria.format !== "ALL" && q.f !== criteria.format) {
        return false;
      }
      if (criteria.roles.length > 0) {
        const hasRole = criteria.roles.some((r) => q.roles.includes(r));
        if (!hasRole) return false;
      }
      if (criteria.stage !== "ALL" && !q.stages.includes(criteria.stage)) {
        return false;
      }
      if (criteria.difficulty !== "ALL" && q.diff !== criteria.difficulty) {
        return false;
      }
      if (criteria.employment !== "ALL" && !q.emp.includes(criteria.employment)) {
        return false;
      }
      if (criteria.topic !== "ALL" && !q.topics.includes(criteria.topic)) {
        return false;
      }
      if (criteria.minSightings > 1 && q.sightings < criteria.minSightings) {
        return false;
      }
      if (criteria.freshness === "hot" && q.b !== "hot") {
        return false;
      }
      if (criteria.freshness === "new" && q.b !== "hot" && q.b !== "new") {
        return false;
      }
      if (criteria.freshness === "90d" && ninetyDaysCutoff > 0 && q.ts < ninetyDaysCutoff) {
        return false;
      }
      if (criteria.progress === "solved" && !progress.solvedIds.has(q.id)) {
        return false;
      }
      if (criteria.progress === "todo" && progress.solvedIds.has(q.id)) {
        return false;
      }
      if (criteria.progress === "bookmarked" && !progress.bookmarkedIds.has(q.id)) {
        return false;
      }
      if (queryNorm.length > 0) {
        const titleMatch = q.t.toLowerCase().includes(queryNorm);
        const companyMatch = q.c.some(
          (name) => name.toLowerCase().includes(queryNorm)
        );
        const topicMatch = q.topics.some(
          (topic) => topic.toLowerCase().includes(queryNorm)
        );
        const roleMatch = q.roles.some(
          (role) => role.toLowerCase().includes(queryNorm)
        );
        const formatMatch = q.f.toLowerCase().includes(queryNorm);
        const slugMatch = q.id.toLowerCase().includes(queryNorm);
        if (!titleMatch && !companyMatch && !topicMatch && !roleMatch && !formatMatch && !slugMatch) {
          return false;
        }
      }
      return true;
    });
    return sortQuestions(filtered, criteria.sortBy, criteria.sortDir);
  }
  function sortQuestions(questions, sortBy, sortDir) {
    const factor = sortDir === "ascending" ? 1 : -1;
    return [...questions].sort((a, b) => {
      let cmp = 0;
      switch (sortBy) {
        case "updated":
          cmp = a.ts - b.ts;
          break;
        case "sightings":
          cmp = a.sightings - b.sightings;
          break;
        case "difficulty":
          cmp = (DIFFICULTY_RANK[a.diff] ?? 99) - (DIFFICULTY_RANK[b.diff] ?? 99);
          break;
        case "company":
          cmp = textCollator.compare(a.c[0] ?? "", b.c[0] ?? "");
          break;
        case "title":
          cmp = textCollator.compare(a.t, b.t);
          break;
        case "format":
          cmp = textCollator.compare(a.f, b.f);
          break;
      }
      if (cmp !== 0) return cmp * factor;
      return b.ts - a.ts;
    });
  }
  function filterCompanies(companies, query, format, role, sortBy) {
    const queryNorm = normalizeText(query);
    const matched = companies.filter((comp) => {
      if (format !== "ALL" && !(comp.formats[format] && comp.formats[format] > 0)) {
        return false;
      }
      if (role !== "ALL" && !comp.roles.includes(role)) {
        return false;
      }
      if (queryNorm.length > 0) {
        const nameHit = comp.name.toLowerCase().includes(queryNorm);
        const domainHit = comp.domain ? comp.domain.toLowerCase().includes(queryNorm) : false;
        if (!nameHit && !domainHit) return false;
      }
      return true;
    });
    return [...matched].sort((a, b) => {
      if (sortBy === "name") {
        return textCollator.compare(a.name, b.name);
      }
      if (sortBy === "recent") {
        if (b.latestTs !== a.latestTs) return b.latestTs - a.latestTs;
        return b.total - a.total;
      }
      const aCount = format === "ALL" ? a.total : a.formats[format] ?? 0;
      const bCount = format === "ALL" ? b.total : b.formats[format] ?? 0;
      if (bCount !== aCount) return bCount - aCount;
      return textCollator.compare(a.name, b.name);
    });
  }
  function getCompanyMonogram(name) {
    const cleaned = name.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "??";
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  function getCompanyAccentHue(name) {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = hash * 31 + name.charCodeAt(i) >>> 0;
    }
    const palette = [188, 198, 165, 214, 255, 178, 38, 325];
    return palette[hash % palette.length];
  }
  function findRelatedQuestions(target, allQuestions, limit = 6) {
    const targetTopics = new Set(target.topics);
    const targetCompanies = new Set(target.c);
    const scored = [];
    for (const q of allQuestions) {
      if (q.id === target.id) continue;
      let score = 0;
      if (q.f === target.f) score += 2;
      for (const t of q.topics) {
        if (targetTopics.has(t)) score += 3;
      }
      for (const c of q.c) {
        if (targetCompanies.has(c)) score += 2;
      }
      if (score >= 4) {
        scored.push({ item: q, score });
      }
    }
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.item.sightings - a.item.sightings;
    });
    return scored.slice(0, limit).map((s) => s.item);
  }
  var TOPIC_HINTS = {
    Array: "Check index invariants, prefix/suffix scans, or in-place partitioning before resorting to extra memory.",
    "Hash Table": "Trade O(n) space for O(1) lookup of seen complements, frequencies, or last-seen indices.",
    "Sliding Window": "Maintain a monotonic window invariant [left..right] and shrink from left as soon as the constraint breaks.",
    "Two Pointers": "Sort or exploit existing monotonicity to converge two indices in O(n) without nested loops.",
    "Binary Search": "Check whether the answer space itself is monotonic (binary search on answer) even if the array is not sorted.",
    "Dynamic Programming": "Define minimal state dp[i]..., write the recurrence transition, and verify base cases + iteration order.",
    Graph: "Model entities as nodes and constraints as directed/weighted edges; choose BFS, DFS, Topo Sort, or Dijkstra.",
    "Union Find": "Use disjoint-set with path compression + union by rank for dynamic connectivity or cycle detection.",
    Heap: "Use a min-heap or max-heap of size K for streaming top-K, merging K sorted streams, or greedy scheduling.",
    Concurrency: "Identify shared mutable state, lock granularity, deadlock ordering, and thread-safe signaling (mutex/condition vars).",
    Streaming: "Separate fast ingestion (append log / Kafka) from windowed aggregation and bounded-memory state stores.",
    Caching: "Analyze read/write ratio, TTL vs invalidation, hot-key mitigation, and thundering-herd protection.",
    "Rate Limiting": "Compare token bucket vs sliding-window log/counter and atomic Redis Lua scripts across distributed nodes."
  };
  function buildPracticeGuide(q) {
    const companyList = q.c.slice(0, 3).join(", ");
    const topicText = q.topics.length > 0 ? q.topics.join(", ") : q.f;
    const stageText = q.stages.length > 0 ? q.stages.join(" / ") : "technical interview";
    const brief = q.summary || `Reported ${stageText} problem at ${companyList} focusing on ${topicText}. Analyze constraints, edge cases, and optimal complexity for "${q.t}".`;
    let checklist;
    if (q.f === "System design") {
      checklist = [
        "Clarify functional & non-functional requirements (QPS, latency SLA, consistency vs availability).",
        "Estimate storage, bandwidth, and peak read/write throughput back-of-the-envelope.",
        "Define core API contracts and primary database schema / partitioning keys.",
        "Sketch high-level data flow (clients, gateway, services, queues, storage, cache).",
        "Deep-dive bottlenecks: hot keys, replication lag, idempotency, failure recovery."
      ];
    } else if (q.f === "Low-level design") {
      checklist = [
        "List core domain entities, value objects, enums, and state transitions.",
        "Design clean interfaces/strategies so new rules or policies plug in without modifying callers.",
        "Handle concurrency, thread safety, locking granularity, and invalid state guards.",
        "Verify key methods with end-to-end sample scenarios and unit-testable boundaries."
      ];
    } else if (q.f === "SQL") {
      checklist = [
        "Verify table grain, primary keys, and whether LEFT JOIN vs INNER JOIN preserves zero-count rows.",
        "Use CTEs to separate filtering/aggregation from window ranking (ROW_NUMBER / DENSE_RANK).",
        "Check NULL semantics, duplicate ties, and date-range boundary inclusivity.",
        "Review index suitability on join/filter/order-by columns."
      ];
    } else if (q.f === "AI coding") {
      checklist = [
        "Inspect service boundaries, request/response schemas, and deterministic test contracts.",
        "Handle partial failures, timeouts, retries with backoff, and idempotent state updates.",
        "Structure clean modular helpers and verify edge cases against local test cases."
      ];
    } else if (q.f === "ML Modeling") {
      checklist = [
        "Clarify business objective, offline evaluation metric, and online guardrails.",
        "Check dataset splitting, label leakage, cold-start behavior, and class imbalance.",
        "Establish a simple interpretable baseline before deep/LLM upgrades.",
        "Diagnose errors across segments (precision/recall slices, calibration, latency budget)."
      ];
    } else if (q.f === "Behavioral") {
      checklist = [
        "Situation & Task: set concise context in 20\u201330 seconds and clarify your specific ownership.",
        "Action: detail 2\u20133 concrete decisions you drove, tradeoffs weighed, and how you aligned others.",
        "Result: quantify impact with before/after metrics, adoption, or reliability gains.",
        "Reflection: state what you learned and what you would change next time."
      ];
    } else {
      checklist = [
        "Restate input/output types, constraints, and corner cases (empty, single item, duplicates, negatives).",
        "Identify the brute-force baseline complexity first, then eliminate repeated work.",
        "Verify time and auxiliary space complexity before writing code.",
        "Dry-run with a small example and boundary case after coding."
      ];
    }
    const topicTips = q.topics.filter((t) => Boolean(TOPIC_HINTS[t])).slice(0, 4).map((topic) => ({ topic, tip: TOPIC_HINTS[topic] }));
    return { brief, checklist, topicTips };
  }
  function defaultLanguageForQuestion(q) {
    if (q.f === "SQL") return "sql";
    if (q.f === "System design" || q.f === "Low-level design" || q.f === "ML Modeling" || q.f === "Behavioral") {
      return "markdown";
    }
    return "java17";
  }
  function normalizeStoredLanguage(lang) {
    if (lang === "java") return "java17";
    const valid = [
      "java21",
      "java17",
      "java8",
      "python",
      "cpp",
      "go",
      "javascript",
      "sql",
      "markdown"
    ];
    return valid.includes(lang) ? lang : "java17";
  }
  function buildStarterCode(q, lang) {
    const fnName = q.t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).slice(0, 4).map(
      (word, idx) => idx === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1)
    ).join("") || "solve";
    switch (lang) {
      case "java8":
        return `// ${q.t} (${q.c.join(", ")}) \u2014 Java 8 (--release 8)
import java.io.*;
import java.util.*;
import java.util.stream.*;

public class Main {
    public static String solve(String input) {
        List<String> tokens = Arrays.stream(input.trim().split("\\\\s+"))
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toList());
        return tokens.isEmpty() ? "Java 8 Ready" : String.join(" | ", tokens);
    }

    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = br.readLine()) != null) {
            if (sb.length() > 0) sb.append("\\n");
            sb.append(line);
        }
        String input = sb.length() > 0 ? sb.toString() : "sample case";
        System.out.println("Output: " + solve(input));
    }
}
`;
      case "java17":
        return `// ${q.t} (${q.c.join(", ")}) \u2014 Java 17 (--release 17)
import java.io.*;
import java.util.*;

public class Main {
    record TestCase(String raw) {}

    public static String solve(TestCase tc) {
        return switch (tc.raw().trim()) {
            case "" -> "Java 17 Ready";
            default -> "Solved: " + tc.raw().trim();
        };
    }

    public static void main(String[] args) throws Exception {
        String stdin = new String(System.in.readAllBytes()).trim();
        var tc = new TestCase(stdin.isEmpty() ? "sample case" : stdin);
        System.out.println(solve(tc));
    }
}
`;
      case "java21":
        return `// ${q.t} (${q.c.join(", ")}) \u2014 Java 21 (Online OpenJDK 21)
import java.io.*;
import java.util.*;

public class Main {
    record Input(List<String> lines) {}

    public static String solve(Input in) {
        if (in.lines().isEmpty()) return "Java 21 Ready";
        return "First=" + in.lines().getFirst() + ", Last=" + in.lines().getLast();
    }

    public static void main(String[] args) throws Exception {
        String stdin = new String(System.in.readAllBytes()).trim();
        List<String> lines = stdin.isEmpty()
                ? List.of("sample-1", "sample-2")
                : Arrays.asList(stdin.split("\\\\R"));
        System.out.println("JVM " + Runtime.version() + " -> " + solve(new Input(lines)));
    }
}
`;
      case "javascript":
        return `// ${q.t} (${q.c.join(", ")})
// Format: ${q.f}${q.diff ? ` | Difficulty: ${q.diff}` : ""}

function ${fnName}(input) {
  return input;
}

const fs = typeof require !== 'undefined' ? require('fs') : null;
const stdin = fs ? fs.readFileSync(0, 'utf8').trim() : '';
console.log('Test 1:', ${fnName}(stdin || 'sample'));
`;
      case "python":
        return `# ${q.t} (${q.c.join(", ")})
# Topics: ${q.topics.join(", ") || q.f}
import sys

def solve(data: str) -> str:
    return f"Processed: {data}"


if __name__ == "__main__":
    raw = sys.stdin.read().strip()
    print(solve(raw or "sample"))
`;
      case "cpp":
        return `// ${q.t} (${q.c.join(", ")})
#include <iostream>
#include <string>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    string line, all;
    while (getline(cin, line)) {
        if (!all.empty()) all += '\\n';
        all += line;
    }
    cout << "C++20 Output: " << (all.empty() ? "sample" : all) << "\\n";
    return 0;
}
`;
      case "go":
        return `// ${q.t} (${q.c.join(", ")})
package main

import (
	"fmt"
	"io"
	"os"
	"strings"
)

func solve(input string) string {
	if input == "" {
		return "Go Ready"
	}
	return "Go Output: " + input
}

func main() {
	b, _ := io.ReadAll(os.Stdin)
	fmt.Println(solve(strings.TrimSpace(string(b))))
}
`;
      case "sql":
        return `-- ${q.t} (${q.c.join(", ")})
-- Local SQLite auto-seeds a sample 'records' table unless you CREATE TABLE your own.
SELECT id, name, department, score
FROM records
ORDER BY score DESC;
`;
      case "markdown":
        if (q.f === "Behavioral") {
          return `# ${q.t}
Company: ${q.c.join(", ")}
Competencies: ${q.topics.join(", ") || "Behavioral"}

## S \u2014 Situation (20s)
- Team / project context and stakes:

## T \u2014 Task
- Your specific responsibility or conflict to resolve:

## A \u2014 Action (Main Focus)
- Step 1 (Decision & tradeoff):
- Step 2 (Execution & collaboration):

## R \u2014 Result & Metrics
- Quantified outcome (latency, revenue, reliability, hours saved):
- Key takeaway / what you'd do differently:
`;
        }
        if (q.f === "ML Modeling") {
          return `# ${q.t}
Companies: ${q.c.join(", ")}
Focus Areas: ${q.topics.join(", ") || "ML Modeling"}

## 1. Objective & Metrics
- Offline metric (AUC / NDCG / RMSE / Calibration):
- Online business & guardrail metrics:

## 2. Data, Features & Leakage Checks
- Training label construction & time-split strategy:
- Key feature families & missing-value handling:

## 3. Modeling Progression & Error Analysis
- Baseline model -> Advanced iteration:
- Failure slice diagnosis & ablation plan:

## 4. Serving, Latency & Monitoring
- Online/offline feature parity & drift alerts:
`;
        }
        return `# ${q.t}
Companies: ${q.c.join(", ")}
Topics: ${q.topics.join(", ") || q.f}

## 1. Functional & Non-Functional Requirements
- Core capabilities:
- Scale / Latency / Consistency targets:

## 2. API & Data Model
- Endpoints / Interfaces:
- Primary entities & storage keys:

## 3. High-Level Architecture & Flow
- Read path:
- Write path:

## 4. Bottlenecks, Concurrency & Failure Modes
- Caching / Sharding / Rate limiting:
- Retries / Backpressure / Monitoring:
`;
    }
  }
  function getDifficultyClass(diff) {
    if (diff === "Easy") return "diff-badge--easy";
    if (diff === "Medium") return "diff-badge--medium";
    if (diff === "Hard") return "diff-badge--hard";
    return "";
  }

  // ../Techno/tools/company-studio/runner.ts
  var WANDBOX_COMPILER_MAP = {
    java8: "openjdk-jdk-21+35",
    java17: "openjdk-jdk-21+35",
    java21: "openjdk-jdk-21+35",
    python: "cpython-3.13.18",
    cpp: "gcc-13.2.0",
    go: "go-1.23.12",
    javascript: "nodejs-20.17.0",
    sql: "sqlite-3.46.1"
  };
  function normalizeJavaForWandbox(code) {
    return code.replace(
      /\bpublic\s+(?=(?:final\s+|abstract\s+)?class\s+[A-Za-z_][A-Za-z0-9_]*)/g,
      ""
    );
  }
  function runInBrowserFallback(code) {
    const logs = [];
    const fakeConsole = {
      log: (...args) => {
        logs.push(
          args.map((a) => typeof a === "object" ? JSON.stringify(a) : String(a)).join(" ")
        );
      },
      warn: (...args) => logs.push(`[warn] ${args.map(String).join(" ")}`),
      error: (...args) => logs.push(`[error] ${args.map(String).join(" ")}`)
    };
    const started = performance.now();
    try {
      const fn = new Function("console", code);
      const result = fn(fakeConsole);
      if (result !== void 0) {
        logs.push(`\u21B3 return: ${typeof result === "object" ? JSON.stringify(result) : String(result)}`);
      }
      return {
        ok: true,
        engine: "browser",
        compiler: "Browser JS Sandbox",
        exitCode: 0,
        stdout: logs.join("\n"),
        stderr: "",
        durationMs: Math.round(performance.now() - started)
      };
    } catch (err) {
      return {
        ok: false,
        engine: "browser",
        compiler: "Browser JS Sandbox",
        exitCode: 1,
        stdout: logs.join("\n"),
        stderr: err instanceof Error ? err.message : String(err),
        durationMs: Math.round(performance.now() - started)
      };
    }
  }
  async function runViaWandboxDirect(lang, code, stdin) {
    const started = performance.now();
    const compiler = WANDBOX_COMPILER_MAP[lang];
    const preparedCode = lang === "java8" || lang === "java17" || lang === "java21" ? normalizeJavaForWandbox(code) : code;
    const resp = await fetch("https://wandbox.org/api/compile.json", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ compiler, code: preparedCode, stdin })
    });
    if (!resp.ok) {
      throw new Error(`Online compiler HTTP ${resp.status}`);
    }
    const data = await resp.json();
    const exitCode = Number(data.status ?? "0");
    const stderr = [data.compiler_error, data.program_error].filter(Boolean).join("\n").trim();
    return {
      ok: exitCode === 0 && !data.compiler_error,
      engine: "online",
      compiler: `Online: ${compiler} (Wandbox)`,
      exitCode: Number.isFinite(exitCode) ? exitCode : 1,
      stdout: data.program_output ?? "",
      stderr,
      durationMs: Math.round(performance.now() - started)
    };
  }
  async function executeProgram(lang, code, stdin) {
    const endpoints = typeof window !== "undefined" && window.location.protocol === "file:" ? ["http://localhost:4180/api/execute"] : ["./api/execute"];
    for (const endpoint of endpoints) {
      try {
        const resp = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lang, code, stdin })
        });
        if (resp.ok) {
          return await resp.json();
        }
      } catch {
      }
    }
    try {
      return await runViaWandboxDirect(lang, code, stdin);
    } catch (err) {
      if (lang === "javascript") {
        return runInBrowserFallback(code);
      }
      return {
        ok: false,
        engine: "online",
        compiler: "Compiler unavailable",
        exitCode: 1,
        stdout: "",
        stderr: err instanceof Error ? err.message : String(err),
        durationMs: 0
      };
    }
  }

  // ../Techno/tools/company-studio/solutions.ts
  var CURATED_PROBLEMS = [
    {
      match: (s) => /\btwo-sum\b|\btwo sum\b/.test(s) && !/ii|iii|iv|bst/.test(s),
      guide: {
        patternName: "Complement Hash Map vs. Sorted Two Pointers",
        approachSteps: [
          {
            title: "1. Brute-Force Baseline \u2014 O(n\xB2) Time, O(1) Space",
            detail: "Check all pairs (i, j) with i < j and return when nums[i] + nums[j] == target."
          },
          {
            title: "2. Eliminate Inner Loop \u2014 O(n) Time, O(n) Space",
            detail: "As you scan each value x at index i, compute need = target - x and check if need already exists in a HashMap<value, index>."
          },
          {
            title: "3. O(1) Auxiliary Space Tradeoff (When Indices Not Required / In-Place Allowed)",
            detail: "Sorting a value array lets Left/Right pointers converge in O(n log n) time and O(1) extra space."
          },
          {
            title: "4. Edge Cases",
            detail: "Insert into map AFTER checking complement so an element never pairs with itself (e.g., target = 6, nums = [3, 3])."
          }
        ],
        hints: [
          "Instead of searching forward for target - nums[i], remember numbers you have already seen on the left.",
          "A HashMap mapping value -> index lets you look up target - nums[i] in O(1) average time.",
          "Check map.containsKey(target - nums[i]) before inserting nums[i] so duplicates like [3, 3] work cleanly."
        ],
        complexities: [
          { approach: "Brute Force (Nested Loops)", time: "O(n\xB2)", space: "O(1)", notes: "Zero extra memory; too slow for n \u2265 10\u2074" },
          { approach: "One-Pass HashMap (Optimal)", time: "O(n)", space: "O(n)", notes: "Preserves original indices in single pass" },
          { approach: "Sort + Two Pointers (Values)", time: "O(n log n)", space: "O(1)", notes: "O(1) space if sorted in-place & values suffice" }
        ],
        solutions: [
          {
            title: "Optimal One-Pass HashMap \u2014 O(n) Time, O(n) Space",
            time: "O(n)",
            space: "O(n)",
            explanation: "Stores seen value -> index in a hash table for single-pass O(n) lookup.",
            code: {
              java: `// Time: O(n) | Space: O(n)
import java.util.*;

public class Main {
    public static int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int need = target - nums[i];
            if (seen.containsKey(need)) {
                return new int[]{seen.get(need), i};
            }
            seen.put(nums[i], i);
        }
        return new int[0];
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(twoSum(new int[]{2, 7, 11, 15}, 9)));
    }
}`,
              python: `# Time: O(n) | Space: O(n)
def two_sum(nums: list[int], target: int) -> list[int]:
    seen: dict[int, int] = {}
    for i, x in enumerate(nums):
        need = target - x
        if need in seen:
            return [seen[need], i]
        seen[x] = i
    return []

print(two_sum([2, 7, 11, 15], 9))`,
              cpp: `// Time: O(n) | Space: O(n)
#include <iostream>
#include <unordered_map>
#include <vector>
using namespace std;

vector<int> twoSum(const vector<int>& nums, int target) {
    unordered_map<int, int> seen;
    for (int i = 0; i < (int)nums.size(); ++i) {
        int need = target - nums[i];
        if (auto it = seen.find(need); it != seen.end()) {
            return {it->second, i};
        }
        seen[nums[i]] = i;
    }
    return {};
}

int main() {
    auto res = twoSum({2, 7, 11, 15}, 9);
    cout << "[" << res[0] << ", " << res[1] << "]\\n";
}`,
              javascript: `// Time: O(n) | Space: O(n)
function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}

console.log(twoSum([2, 7, 11, 15], 9));`
            }
          },
          {
            title: "Two Pointers (Sorted Input) \u2014 O(n) Time, O(1) Space",
            time: "O(n) on sorted / O(n log n) unsorted",
            space: "O(1)",
            explanation: "When input is already sorted (Two Sum II) or values only are needed in-place, two pointers eliminate the O(n) map.",
            code: {
              java: `// Time: O(n) if sorted (O(n log n) with sort) | Space: O(1)
import java.util.*;

public class Main {
    public static int[] twoSumSorted(int[] nums, int target) {
        int l = 0, r = nums.length - 1;
        while (l < r) {
            int sum = nums[l] + nums[r];
            if (sum == target) return new int[]{l, r};
            if (sum < target) l++;
            else r--;
        }
        return new int[0];
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(twoSumSorted(new int[]{2, 7, 11, 15}, 9)));
    }
}`,
              python: `# Time: O(n) if sorted | Space: O(1)
def two_sum_sorted(nums: list[int], target: int) -> list[int]:
    l, r = 0, len(nums) - 1
    while l < r:
        s = nums[l] + nums[r]
        if s == target:
            return [l, r]
        if s < target:
            l += 1
        else:
            r -= 1
    return []

print(two_sum_sorted([2, 7, 11, 15], 9))`,
              cpp: `// Time: O(n) if sorted | Space: O(1)
#include <iostream>
#include <vector>
using namespace std;

vector<int> twoSumSorted(const vector<int>& nums, int target) {
    int l = 0, r = (int)nums.size() - 1;
    while (l < r) {
        int sum = nums[l] + nums[r];
        if (sum == target) return {l, r};
        if (sum < target) ++l;
        else --r;
    }
    return {};
}

int main() {
    auto res = twoSumSorted({2, 7, 11, 15}, 9);
    cout << "[" << res[0] << ", " << res[1] << "]\\n";
}`,
              javascript: `// Time: O(n) if sorted | Space: O(1)
function twoSumSorted(nums, target) {
  let l = 0, r = nums.length - 1;
  while (l < r) {
    const sum = nums[l] + nums[r];
    if (sum === target) return [l, r];
    if (sum < target) l++;
    else r--;
  }
  return [];
}

console.log(twoSumSorted([2, 7, 11, 15], 9));`
            }
          }
        ]
      }
    },
    {
      match: (s) => /maximum-subarray|maximum subarray/.test(s),
      guide: {
        patternName: "Kadane's Algorithm (Rolling DP State)",
        approachSteps: [
          {
            title: "1. Brute Force \u2014 O(n\xB2) Time, O(1) Space",
            detail: "Evaluate every subarray [i..j] with a running sum."
          },
          {
            title: "2. Prefix / Tabular DP \u2014 O(n) Time, O(n) Space",
            detail: "dp[i] = max(nums[i], dp[i - 1] + nums[i]) stores the best subarray ending at index i."
          },
          {
            title: "3. Rolling Variable Optimization \u2014 O(n) Time, O(1) Space",
            detail: "Since dp[i] only depends on dp[i - 1], replace the dp[] array with a single scalar curSum."
          },
          {
            title: "4. Edge Cases",
            detail: "Initialize curSum and bestSum to nums[0] (NOT 0) so all-negative arrays return the largest negative number."
          }
        ],
        hints: [
          "If the best subarray ending at index i-1 has a negative sum, extending it only hurts nums[i].",
          "At each index i, decide between starting fresh at nums[i] or extending: cur = max(nums[i], cur + nums[i]).",
          "Do not initialize best = 0; initialize both cur and best to nums[0] to handle all-negative inputs."
        ],
        complexities: [
          { approach: "Brute Force", time: "O(n\xB2)", space: "O(1)", notes: "Checks all O(n\xB2) subarrays" },
          { approach: "1D DP Table", time: "O(n)", space: "O(n)", notes: "Stores dp[i] for every index" },
          { approach: "Kadane's Rolling State (Optimal)", time: "O(n)", space: "O(1)", notes: "Single pass, constant memory" }
        ],
        solutions: [
          {
            title: "Kadane's Algorithm \u2014 O(n) Time, O(1) Space",
            time: "O(n)",
            space: "O(1)",
            explanation: "Compresses 1D DP into two scalars (cur and best) for optimal O(n) time and O(1) space.",
            code: {
              java: `// Time: O(n) | Space: O(1)
public class Main {
    public static int maxSubArray(int[] nums) {
        int cur = nums[0], best = nums[0];
        for (int i = 1; i < nums.length; i++) {
            cur = Math.max(nums[i], cur + nums[i]);
            best = Math.max(best, cur);
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println(maxSubArray(new int[]{-2, 1, -3, 4, -1, 2, 1, -5, 4}));
    }
}`,
              python: `# Time: O(n) | Space: O(1)
def max_subarray(nums: list[int]) -> int:
    cur = best = nums[0]
    for x in nums[1:]:
        cur = max(x, cur + x)
        best = max(best, cur)
    return best

print(max_subarray([-2, 1, -3, 4, -1, 2, 1, -5, 4]))`,
              cpp: `// Time: O(n) | Space: O(1)
#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

int maxSubArray(const vector<int>& nums) {
    int cur = nums[0], best = nums[0];
    for (size_t i = 1; i < nums.size(); ++i) {
        cur = max(nums[i], cur + nums[i]);
        best = max(best, cur);
    }
    return best;
}

int main() {
    cout << maxSubArray({-2, 1, -3, 4, -1, 2, 1, -5, 4}) << "\\n";
}`,
              javascript: `// Time: O(n) | Space: O(1)
function maxSubArray(nums) {
  let cur = nums[0], best = nums[0];
  for (let i = 1; i < nums.length; i++) {
    cur = Math.max(nums[i], cur + nums[i]);
    best = Math.max(best, cur);
  }
  return best;
}

console.log(maxSubArray([-2, 1, -3, 4, -1, 2, 1, -5, 4]));`
            }
          }
        ]
      }
    },
    {
      match: (s) => /reverse.*linked.*list/.test(s),
      guide: {
        patternName: "In-Place Pointer Reversal (O(1) Space)",
        approachSteps: [
          {
            title: "1. Recursive / Stack Approach \u2014 O(n) Time, O(n) Space",
            detail: "Push nodes onto a stack or recurse to the tail and reverse pointers on unwind."
          },
          {
            title: "2. Iterative Three-Pointer Reversal \u2014 O(n) Time, O(1) Space",
            detail: "Maintain prev = null, curr = head. Save next = curr.next, point curr.next = prev, then advance prev = curr, curr = next."
          },
          {
            title: "3. Edge Cases",
            detail: "Empty list (null) and single-node list return immediately without dereferencing null."
          }
        ],
        hints: [
          "Before overwriting curr.next to point backward, save curr.next in a temporary variable.",
          "Use two pointers prev (initially null) and curr (initially head) and advance both in a single loop.",
          "When curr reaches null, prev points to the new head of the reversed list."
        ],
        complexities: [
          { approach: "Recursive / Explicit Stack", time: "O(n)", space: "O(n)", notes: "Uses O(n) call-stack frames" },
          { approach: "Iterative 3-Pointer (Optimal)", time: "O(n)", space: "O(1)", notes: "Rewires links in-place in one pass" }
        ],
        solutions: [
          {
            title: "Iterative In-Place Reversal \u2014 O(n) Time, O(1) Space",
            time: "O(n)",
            space: "O(1)",
            explanation: "Reverses next pointers in one pass using three local references.",
            code: {
              java: `// Time: O(n) | Space: O(1)
public class Main {
    static class ListNode {
        int val; ListNode next;
        ListNode(int v, ListNode n) { val = v; next = n; }
    }

    public static ListNode reverseList(ListNode head) {
        ListNode prev = null, curr = head;
        while (curr != null) {
            ListNode next = curr.next;
            curr.next = prev;
            prev = curr;
            curr = next;
        }
        return prev;
    }

    public static void main(String[] args) {
        ListNode head = new ListNode(1, new ListNode(2, new ListNode(3, null)));
        for (ListNode p = reverseList(head); p != null; p = p.next) {
            System.out.print(p.val + (p.next != null ? " -> " : "\\n"));
        }
    }
}`,
              python: `# Time: O(n) | Space: O(1)
class ListNode:
    def __init__(self, val=0, nxt=None):
        self.val, self.next = val, nxt

def reverse_list(head: ListNode | None) -> ListNode | None:
    prev, curr = None, head
    while curr:
        nxt = curr.next
        curr.next = prev
        prev, curr = curr, nxt
    return prev

h = ListNode(1, ListNode(2, ListNode(3)))
res = []
p = reverse_list(h)
while p:
    res.append(str(p.val))
    p = p.next
print(" -> ".join(res))`,
              cpp: `// Time: O(n) | Space: O(1)
#include <iostream>
using namespace std;

struct ListNode { int val; ListNode* next; };

ListNode* reverseList(ListNode* head) {
    ListNode *prev = nullptr, *curr = head;
    while (curr) {
        ListNode* nxt = curr->next;
        curr->next = prev;
        prev = curr;
        curr = nxt;
    }
    return prev;
}

int main() {
    ListNode n3{3, nullptr}, n2{2, &n3}, n1{1, &n2};
    for (auto* p = reverseList(&n1); p; p = p->next) cout << p->val << " ";
}`,
              javascript: `// Time: O(n) | Space: O(1)
function reverseList(head) {
  let prev = null, curr = head;
  while (curr) {
    const next = curr.next;
    curr.next = prev;
    prev = curr;
    curr = next;
  }
  return prev;
}

const head = { val: 1, next: { val: 2, next: { val: 3, next: null } } };
const out = [];
for (let p = reverseList(head); p; p = p.next) out.push(p.val);
console.log(out.join(' -> '));`
            }
          }
        ]
      }
    },
    {
      match: (s) => /subarray.*product.*k|subarrays-product-equals-k/.test(s),
      guide: {
        patternName: "Positive Product Sliding Window (O(n) Time, O(1) Space)",
        approachSteps: [
          {
            title: "1. Brute Force \u2014 O(n\xB2) Time, O(1) Space",
            detail: "Try every start index i and multiply forward until the running product exceeds k."
          },
          {
            title: "2. Monotonic At-Most-K Window \u2014 O(n) Time, O(1) Space",
            detail: "For positive integers, countSubarraysWithProductExactly(k) = countAtMost(k) - countAtMost(k - 1). Expand right *= nums[right], shrink left while prod > limit."
          },
          {
            title: "3. Zero & Negative Handling \u2014 O(n) Time, O(n) Space / O(1) Zero Reset",
            detail: "Reset the window past any 0 (since product resets to 0); if negatives exist, track prefix products / zero-separated segments."
          },
          {
            title: "4. Edge Cases",
            detail: "k <= 0 for strictly positive arrays returns 0; use long / 64-bit integer for running product to prevent overflow."
          }
        ],
        hints: [
          "Counting subarrays with product == k is equivalent to atMost(k) - atMost(k - 1) when numbers are positive integers.",
          "In atMost(limit), multiply prod *= nums[right] and divide by nums[left++] while prod > limit; each right adds (right - left + 1) subarrays.",
          "Both pointers only move forward, giving O(n) total time and O(1) extra space."
        ],
        complexities: [
          { approach: "Brute Force", time: "O(n\xB2)", space: "O(1)", notes: "Checks all subarrays" },
          { approach: "Prefix Segment Map (Negatives/Zeros)", time: "O(n)", space: "O(n)", notes: "Stores prefix counts per zero-split segment" },
          { approach: "At-Most Sliding Window (Optimal Positive)", time: "O(n)", space: "O(1)", notes: "Single pass, constant extra memory" }
        ],
        solutions: [
          {
            title: "At-Most-K Product Sliding Window \u2014 O(n) Time, O(1) Space",
            time: "O(n)",
            space: "O(1)",
            explanation: "Computes countAtMost(k) - countAtMost(k - 1) in linear time and constant O(1) auxiliary space.",
            code: {
              java: `// Time: O(n) | Space: O(1)
public class Main {
    private static long atMostProduct(int[] nums, long limit) {
        if (limit < 1) return 0;
        long prod = 1, count = 0;
        int left = 0;
        for (int right = 0; right < nums.length; right++) {
            prod *= nums[right];
            while (left <= right && prod > limit) {
                prod /= nums[left++];
            }
            count += right - left + 1;
        }
        return count;
    }

    public static long countProductEqualsK(int[] nums, long k) {
        return atMostProduct(nums, k) - atMostProduct(nums, k - 1);
    }

    public static void main(String[] args) {
        System.out.println(countProductEqualsK(new int[]{10, 5, 2, 6}, 10));
    }
}`,
              python: `# Time: O(n) | Space: O(1)
def at_most_product(nums: list[int], limit: int) -> int:
    if limit < 1:
        return 0
    prod, left, count = 1, 0, 0
    for right, x in enumerate(nums):
        prod *= x
        while left <= right and prod > limit:
            prod //= nums[left]
            left += 1
        count += right - left + 1
    return count

def count_product_equals_k(nums: list[int], k: int) -> int:
    return at_most_product(nums, k) - at_most_product(nums, k - 1)

print(count_product_equals_k([10, 5, 2, 6], 10))`,
              cpp: `// Time: O(n) | Space: O(1)
#include <iostream>
#include <vector>
using namespace std;

long long atMostProduct(const vector<int>& nums, long long limit) {
    if (limit < 1) return 0;
    long long prod = 1, count = 0;
    int left = 0;
    for (int right = 0; right < (int)nums.size(); ++right) {
        prod *= nums[right];
        while (left <= right && prod > limit) prod /= nums[left++];
        count += right - left + 1;
    }
    return count;
}

int main() {
    vector<int> a{10, 5, 2, 6};
    cout << atMostProduct(a, 10) - atMostProduct(a, 9) << "\\n";
}`,
              javascript: `// Time: O(n) | Space: O(1)
function atMostProduct(nums, limit) {
  if (limit < 1) return 0;
  let prod = 1, left = 0, count = 0;
  for (let right = 0; right < nums.length; right++) {
    prod *= nums[right];
    while (left <= right && prod > limit) prod /= nums[left++];
    count += right - left + 1;
  }
  return count;
}

console.log(atMostProduct([10, 5, 2, 6], 10) - atMostProduct([10, 5, 2, 6], 9));`
            }
          }
        ]
      }
    },
    {
      match: (s) => /subarray.*sum.*k/.test(s),
      guide: {
        patternName: "Prefix Sum/Product HashMap (O(n)) vs. Positive Sliding Window (O(1))",
        approachSteps: [
          {
            title: "1. Brute Force \u2014 O(n\xB2) Time, O(1) Space",
            detail: "Enumerate every start i and extend j to n - 1 updating the running sum or product."
          },
          {
            title: "2. Prefix + HashMap (General Inputs) \u2014 O(n) Time, O(n) Space",
            detail: "Track cumulative prefix and store freq[prefix] in a HashMap (seeded with {0: 1}). Each step adds freq[prefix - k]."
          },
          {
            title: "3. O(1) Space Sliding Window (When All Elements > 0 / < k)",
            detail: "For strictly positive integers with bounded product/sum, shrink left while window exceeds target to achieve O(n) time and O(1) space."
          },
          {
            title: "4. Edge Cases",
            detail: "Seed freq.put(0, 1) for subarrays starting at index 0; watch for zeros in product problems (reset prefix on 0)."
          }
        ],
        hints: [
          "A subarray [i..j] sums to k whenever prefix[j] - prefix[i - 1] == k, i.e. prefix[i - 1] == prefix[j] - k.",
          "Maintain a HashMap of prefixSum -> occurrence count, initialized with {0: 1} before iterating.",
          "If inputs are strictly positive (e.g., product < k or sum == k with positives), a two-pointer window runs in O(n) time and O(1) space."
        ],
        complexities: [
          { approach: "Brute Force", time: "O(n\xB2)", space: "O(1)", notes: "Checks all pairs (i, j)" },
          { approach: "Prefix Sum + HashMap (Negatives OK)", time: "O(n)", space: "O(n)", notes: "Handles negatives & zeros in O(n)" },
          { approach: "Sliding Window (Positive Only)", time: "O(n)", space: "O(1)", notes: "Constant memory when monotonic" }
        ],
        solutions: [
          {
            title: "Prefix Sum + HashMap \u2014 O(n) Time, O(n) Space",
            time: "O(n)",
            space: "O(n)",
            explanation: "Counts valid subarrays in a single pass, supporting negative numbers and zeros.",
            code: {
              java: `// Time: O(n) | Space: O(n)
import java.util.*;

public class Main {
    public static int subarraySum(int[] nums, int k) {
        Map<Integer, Integer> freq = new HashMap<>();
        freq.put(0, 1);
        int prefix = 0, count = 0;
        for (int x : nums) {
            prefix += x;
            count += freq.getOrDefault(prefix - k, 0);
            freq.put(prefix, freq.getOrDefault(prefix, 0) + 1);
        }
        return count;
    }

    public static void main(String[] args) {
        System.out.println(subarraySum(new int[]{1, 1, 1}, 2));
    }
}`,
              python: `# Time: O(n) | Space: O(n)
from collections import defaultdict

def subarray_sum(nums: list[int], k: int) -> int:
    freq = defaultdict(int, {0: 1})
    prefix = count = 0
    for x in nums:
        prefix += x
        count += freq[prefix - k]
        freq[prefix] += 1
    return count

print(subarray_sum([1, 1, 1], 2))`,
              cpp: `// Time: O(n) | Space: O(n)
#include <iostream>
#include <unordered_map>
#include <vector>
using namespace std;

int subarraySum(const vector<int>& nums, int k) {
    unordered_map<int, int> freq{{0, 1}};
    int prefix = 0, count = 0;
    for (int x : nums) {
        prefix += x;
        if (auto it = freq.find(prefix - k); it != freq.end()) count += it->second;
        freq[prefix]++;
    }
    return count;
}

int main() {
    cout << subarraySum({1, 1, 1}, 2) << "\\n";
}`,
              javascript: `// Time: O(n) | Space: O(n)
function subarraySum(nums, k) {
  const freq = new Map([[0, 1]]);
  let prefix = 0, count = 0;
  for (const x of nums) {
    prefix += x;
    count += freq.get(prefix - k) ?? 0;
    freq.set(prefix, (freq.get(prefix) ?? 0) + 1);
  }
  return count;
}

console.log(subarraySum([1, 1, 1], 2));`
            }
          },
          {
            title: "Positive-Only Sliding Window \u2014 O(n) Time, O(1) Space",
            time: "O(n)",
            space: "O(1)",
            explanation: "When all numbers are positive, expanding right and shrinking left achieves O(1) extra space.",
            code: {
              java: `// Time: O(n) | Space: O(1) (for strictly positive arrays)
public class Main {
    public static int countAtMostSum(int[] nums, int k) {
        int left = 0, sum = 0, count = 0;
        for (int right = 0; right < nums.length; right++) {
            sum += nums[right];
            while (left <= right && sum > k) sum -= nums[left++];
            count += right - left + 1;
        }
        return count;
    }

    public static int subarraySumPositive(int[] nums, int k) {
        return countAtMostSum(nums, k) - countAtMostSum(nums, k - 1);
    }

    public static void main(String[] args) {
        System.out.println(subarraySumPositive(new int[]{1, 1, 1}, 2));
    }
}`,
              python: `# Time: O(n) | Space: O(1) (positive arrays)
def count_at_most(nums: list[int], k: int) -> int:
    if k < 0:
        return 0
    left = s = count = 0
    for right, x in enumerate(nums):
        s += x
        while s > k:
            s -= nums[left]
            left += 1
        count += right - left + 1
    return count

print(count_at_most([1, 1, 1], 2) - count_at_most([1, 1, 1], 1))`,
              cpp: `// Time: O(n) | Space: O(1) (positive arrays)
#include <iostream>
#include <vector>
using namespace std;

int atMost(const vector<int>& nums, int k) {
    if (k < 0) return 0;
    int left = 0, sum = 0, cnt = 0;
    for (int right = 0; right < (int)nums.size(); ++right) {
        sum += nums[right];
        while (sum > k) sum -= nums[left++];
        cnt += right - left + 1;
    }
    return cnt;
}

int main() {
    cout << atMost({1, 1, 1}, 2) - atMost({1, 1, 1}, 1) << "\\n";
}`,
              javascript: `// Time: O(n) | Space: O(1) (positive arrays)
function atMost(nums, k) {
  if (k < 0) return 0;
  let left = 0, sum = 0, count = 0;
  for (let right = 0; right < nums.length; right++) {
    sum += nums[right];
    while (sum > k) sum -= nums[left++];
    count += right - left + 1;
  }
  return count;
}

console.log(atMost([1, 1, 1], 2) - atMost([1, 1, 1], 1));`
            }
          }
        ]
      }
    }
  ];
  var PATTERN_PRESETS = [
    {
      name: "Sliding Window (Monotonic Two-Pointer Window)",
      keywords: ["substring", "subarray", "window", "consecutive", "longest", "shortest"],
      topics: ["Sliding Window"],
      approachSteps: (q) => [
        {
          title: "1. Brute Force \u2014 O(n\xB2) Time, O(1)\u2013O(n) Space",
          detail: `Check every valid window [left..right] for "${q.t}" from scratch.`
        },
        {
          title: "2. Maintain Window Invariant \u2014 O(n) Time",
          detail: "Expand right one step at a time and update window state; while the window violates the constraint, shrink left."
        },
        {
          title: "3. O(n) Space vs. O(1) Space Choice",
          detail: "Use an int[128]/int[26] fixed array or scalar counters for O(1) space when the alphabet/state is bounded; use a HashMap (O(n) space) for arbitrary values."
        },
        {
          title: "4. Edge Cases",
          detail: "Empty input, window size larger than array length, and updating the answer before vs. after shrinking."
        }
      ],
      hints: (q) => [
        `Notice "${q.t}" asks about a contiguous slice; ask whether expanding right preserves monotonicity so left never moves backward.`,
        "Each index enters and leaves the window at most once, guaranteeing O(n) total operations.",
        "Use a fixed int[128] array or rolling counter for O(1) auxiliary space when keys are ASCII/integers, or HashMap for O(n) space."
      ],
      complexities: [
        { approach: "Brute Force", time: "O(n\xB2)", space: "O(1)", notes: "Recomputes window per pair" },
        { approach: "Sliding Window + HashMap", time: "O(n)", space: "O(n)", notes: "Arbitrary key domain" },
        { approach: "Sliding Window + Fixed Array/Scalar", time: "O(n)", space: "O(1)", notes: "O(1) space for fixed alphabet or numeric sum" }
      ],
      solutions: [
        {
          title: "Sliding Window Template \u2014 O(n) Time, O(1) Fixed Space",
          time: "O(n)",
          space: "O(1) (fixed ASCII) / O(k) distinct",
          explanation: "Each pointer moves at most n times; fixed-size frequency array avoids unbounded O(n) heap allocations.",
          code: {
            java: `// Time: O(n) | Space: O(1) (fixed 128 ASCII table)
import java.util.*;

public class Main {
    public static int longestUniqueWindow(String s) {
        int[] last = new int[128];
        Arrays.fill(last, -1);
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            char ch = s.charAt(right);
            if (last[ch] >= left) left = last[ch] + 1;
            last[ch] = right;
            best = Math.max(best, right - left + 1);
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println(longestUniqueWindow("abcabcbb"));
    }
}`,
            python: `# Time: O(n) | Space: O(min(n, charset)) -> O(1) for ASCII
def longest_unique_window(s: str) -> int:
    last: dict[str, int] = {}
    left = best = 0
    for right, ch in enumerate(s):
        if last.get(ch, -1) >= left:
            left = last[ch] + 1
        last[ch] = right
        best = max(best, right - left + 1)
    return best

print(longest_unique_window("abcabcbb"))`,
            cpp: `// Time: O(n) | Space: O(1)
#include <algorithm>
#include <array>
#include <iostream>
#include <string>
using namespace std;

int longestUniqueWindow(const string& s) {
    array<int, 128> last;
    last.fill(-1);
    int left = 0, best = 0;
    for (int right = 0; right < (int)s.size(); ++right) {
        unsigned char ch = s[right];
        if (last[ch] >= left) left = last[ch] + 1;
        last[ch] = right;
        best = max(best, right - left + 1);
    }
    return best;
}

int main() {
    cout << longestUniqueWindow("abcabcbb") << "\\n";
}`,
            javascript: `// Time: O(n) | Space: O(1) (bounded ASCII)
function longestUniqueWindow(s) {
  const last = new Int32Array(128).fill(-1);
  let left = 0, best = 0;
  for (let right = 0; right < s.length; right++) {
    const code = s.charCodeAt(right);
    if (last[code] >= left) left = last[code] + 1;
    last[code] = right;
    best = Math.max(best, right - left + 1);
  }
  return best;
}

console.log(longestUniqueWindow('abcabcbb'));`
          }
        }
      ]
    },
    {
      name: "Two Pointers (In-Place Convergence)",
      keywords: ["palindrome", "pair", "merge", "partition", "remove", "sort colors", "rearrange"],
      topics: ["Two Pointers"],
      approachSteps: (q) => [
        {
          title: "1. Extra-Array Baseline \u2014 O(n) Time, O(n) Space",
          detail: `Allocate a copy buffer to collect or rearrange elements for "${q.t}".`
        },
        {
          title: "2. In-Place Two Pointers \u2014 O(n) Time, O(1) Space",
          detail: "Use slow/fast pointers (same direction) or left/right pointers (opposite ends) to mutate or converge in constant extra space."
        },
        {
          title: "3. Verify Pointer Invariants",
          detail: "Ensure loop condition (l < r vs l <= r) and tie-breaking branches advance at least one pointer every step."
        }
      ],
      hints: (q) => [
        `Can "${q.t}" avoid allocating a second array by tracking a write index or converging from both ends?`,
        "Keep an invariant on [0..slow) (already processed) while fast scans ahead in a single O(n) pass.",
        "Opposite-end pointers (left, right) achieve O(n) time and O(1) space when the input is ordered or symmetric."
      ],
      complexities: [
        { approach: "Auxiliary Buffer Copy", time: "O(n)", space: "O(n)", notes: "Simple to write, uses extra array" },
        { approach: "In-Place Two Pointers (Optimal)", time: "O(n)", space: "O(1)", notes: "Zero extra heap allocations" }
      ],
      solutions: [
        {
          title: "In-Place Read/Write Two Pointers \u2014 O(n) Time, O(1) Space",
          time: "O(n)",
          space: "O(1)",
          explanation: "Processes elements in-place using only two index pointers (O(1) space).",
          code: {
            java: `// Time: O(n) | Space: O(1)
import java.util.*;

public class Main {
    public static int compactUnique(int[] nums) {
        if (nums.length == 0) return 0;
        int write = 1;
        for (int read = 1; read < nums.length; read++) {
            if (nums[read] != nums[write - 1]) {
                nums[write++] = nums[read];
            }
        }
        return write;
    }

    public static void main(String[] args) {
        int[] a = {1, 1, 2, 2, 3};
        int k = compactUnique(a);
        System.out.println(Arrays.toString(Arrays.copyOf(a, k)));
    }
}`,
            python: `# Time: O(n) | Space: O(1)
def compact_unique(nums: list[int]) -> int:
    if not nums:
        return 0
    write = 1
    for read in range(1, len(nums)):
        if nums[read] != nums[write - 1]:
            nums[write] = nums[read]
            write += 1
    return write

arr = [1, 1, 2, 2, 3]
print(arr[:compact_unique(arr)])`,
            cpp: `// Time: O(n) | Space: O(1)
#include <iostream>
#include <vector>
using namespace std;

int compactUnique(vector<int>& nums) {
    if (nums.empty()) return 0;
    int write = 1;
    for (int read = 1; read < (int)nums.size(); ++read) {
        if (nums[read] != nums[write - 1]) nums[write++] = nums[read];
    }
    return write;
}

int main() {
    vector<int> a{1, 1, 2, 2, 3};
    int k = compactUnique(a);
    for (int i = 0; i < k; ++i) cout << a[i] << " ";
}`,
            javascript: `// Time: O(n) | Space: O(1)
function compactUnique(nums) {
  if (nums.length === 0) return 0;
  let write = 1;
  for (let read = 1; read < nums.length; read++) {
    if (nums[read] !== nums[write - 1]) nums[write++] = nums[read];
  }
  return write;
}

const arr = [1, 1, 2, 2, 3];
console.log(arr.slice(0, compactUnique(arr)));`
          }
        }
      ]
    },
    {
      name: "Dynamic Programming (Tabulation -> O(1) Rolling State)",
      keywords: ["dp", "ways", "minimum cost", "maximum", "subsequence", "partition", "knapsack"],
      topics: ["Dynamic Programming"],
      approachSteps: (q) => [
        {
          title: "1. Recursive Subproblems (Exponential -> Memoized)",
          detail: `Express "${q.t}" as state(i, ...) with base cases and memoize overlapping states in O(states) time & space.`
        },
        {
          title: "2. Bottom-Up 1D/2D Tabulation \u2014 O(n) Time, O(n) Space",
          detail: "Compute dp[i] iteratively in topological dependency order."
        },
        {
          title: "3. Space Optimization \u2014 O(n) Time, O(1) Space",
          detail: "If dp[i] only reads dp[i - 1] and dp[i - 2] (or prev row), collapse dp[] into two scalar variables for O(1) space."
        }
      ],
      hints: (q) => [
        `Define the smallest state that captures all future choices for "${q.t}" (e.g., dp[i] = best answer ending at or up to i).`,
        "Write the recurrence transition first with a 1D array (O(n) time, O(n) space) to verify correctness.",
        "Check which previous indices dp[i] actually reads \u2014 usually just 1 or 2 prior states, letting you compress space to O(1)."
      ],
      complexities: [
        { approach: "Naive Recursion", time: "O(2\u207F)", space: "O(n)", notes: "Recomputes overlapping subproblems" },
        { approach: "1D DP Table", time: "O(n)", space: "O(n)", notes: "Linear time with full history array" },
        { approach: "Rolling-Variable DP (Space-Optimized)", time: "O(n)", space: "O(1)", notes: "Keeps only the needed prior states" }
      ],
      solutions: [
        {
          title: "Linear DP: Tabulated O(n) Space vs. Rolling O(1) Space",
          time: "O(n)",
          space: "O(1) (rolling) / O(n) (tabulated)",
          explanation: "Demonstrates compressing a linear O(n)-space DP recurrence into O(1) rolling variables.",
          code: {
            java: `// Time: O(n) | Space: O(1) rolling state (down from O(n) dp[])
public class Main {
    public static int solveLinearDP(int[] cost) {
        int prev2 = 0, prev1 = 0;
        for (int c : cost) {
            int cur = Math.max(prev1, prev2 + c);
            prev2 = prev1;
            prev1 = cur;
        }
        return prev1;
    }

    public static void main(String[] args) {
        System.out.println(solveLinearDP(new int[]{2, 7, 9, 3, 1}));
    }
}`,
            python: `# Time: O(n) | Space: O(1) rolling state
def solve_linear_dp(nums: list[int]) -> int:
    prev2 = prev1 = 0
    for x in nums:
        prev2, prev1 = prev1, max(prev1, prev2 + x)
    return prev1

print(solve_linear_dp([2, 7, 9, 3, 1]))`,
            cpp: `// Time: O(n) | Space: O(1) rolling state
#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

int solveLinearDP(const vector<int>& nums) {
    int prev2 = 0, prev1 = 0;
    for (int x : nums) {
        int cur = max(prev1, prev2 + x);
        prev2 = prev1;
        prev1 = cur;
    }
    return prev1;
}

int main() {
    cout << solveLinearDP({2, 7, 9, 3, 1}) << "\\n";
}`,
            javascript: `// Time: O(n) | Space: O(1) rolling state
function solveLinearDP(nums) {
  let prev2 = 0, prev1 = 0;
  for (const x of nums) {
    const cur = Math.max(prev1, prev2 + x);
    prev2 = prev1;
    prev1 = cur;
  }
  return prev1;
}

console.log(solveLinearDP([2, 7, 9, 3, 1]));`
          }
        }
      ]
    },
    {
      name: "Monotonic Stack / Parentheses / Next Greater",
      keywords: ["stack", "parenthes", "bracket", "greater", "temperature", "histogram", "monotonic"],
      topics: ["Stack"],
      approachSteps: (q) => [
        {
          title: "1. Brute Force \u2014 O(n\xB2) Time, O(1) Space",
          detail: `For each element in "${q.t}", scan right/left until the first matching or larger element is found.`
        },
        {
          title: "2. Monotonic Stack \u2014 O(n) Time, O(n) Space",
          detail: "Store unresolved indices in a stack; each element is pushed once and popped at most once -> O(n) amortized."
        },
        {
          title: "3. O(1) Space Case",
          detail: "If tracking only nesting balance of a single bracket type or running min/max, replace the stack with an integer counter."
        }
      ],
      hints: (q) => [
        `Notice "${q.t}" resolves elements when a later element invalidates or closes earlier waiting elements.`,
        "Push indices (not just values) onto a stack so you can compute distances or update result[idx] on pop.",
        "Every index enters and leaves the stack at most once: total time is O(n) with O(n) worst-case stack space."
      ],
      complexities: [
        { approach: "Nested Scan", time: "O(n\xB2)", space: "O(1)", notes: "Scans ahead for every index" },
        { approach: "Monotonic Stack (Optimal)", time: "O(n)", space: "O(n)", notes: "Each index pushed & popped \u2264 1 time" }
      ],
      solutions: [
        {
          title: "Monotonic Stack \u2014 O(n) Time, O(n) Space",
          time: "O(n)",
          space: "O(n)",
          explanation: "Resolves waiting indices in linear O(n) time using an index stack.",
          code: {
            java: `// Time: O(n) | Space: O(n)
import java.util.*;

public class Main {
    public static int[] nextGreaterDistance(int[] arr) {
        int[] ans = new int[arr.length];
        Deque<Integer> st = new ArrayDeque<>();
        for (int i = 0; i < arr.length; i++) {
            while (!st.isEmpty() && arr[st.peek()] < arr[i]) {
                int idx = st.pop();
                ans[idx] = i - idx;
            }
            st.push(i);
        }
        return ans;
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(nextGreaterDistance(new int[]{73, 74, 75, 71, 69, 72, 76, 73})));
    }
}`,
            python: `# Time: O(n) | Space: O(n)
def next_greater_distance(arr: list[int]) -> list[int]:
    ans = [0] * len(arr)
    stack: list[int] = []
    for i, val in enumerate(arr):
        while stack and arr[stack[-1]] < val:
            idx = stack.pop()
            ans[idx] = i - idx
        stack.append(i)
    return ans

print(next_greater_distance([73, 74, 75, 71, 69, 72, 76, 73]))`,
            cpp: `// Time: O(n) | Space: O(n)
#include <iostream>
#include <vector>
using namespace std;

vector<int> nextGreater(const vector<int>& arr) {
    vector<int> ans(arr.size(), 0), st;
    for (int i = 0; i < (int)arr.size(); ++i) {
        while (!st.empty() && arr[st.back()] < arr[i]) {
            int idx = st.back(); st.pop_back();
            ans[idx] = i - idx;
        }
        st.push_back(i);
    }
    return ans;
}

int main() {
    for (int x : nextGreater({73, 74, 75, 71, 69, 72, 76, 73})) cout << x << " ";
}`,
            javascript: `// Time: O(n) | Space: O(n)
function nextGreaterDistance(arr) {
  const ans = new Array(arr.length).fill(0);
  const st = [];
  for (let i = 0; i < arr.length; i++) {
    while (st.length && arr[st[st.length - 1]] < arr[i]) {
      const idx = st.pop();
      ans[idx] = i - idx;
    }
    st.push(i);
  }
  return ans;
}

console.log(nextGreaterDistance([73, 74, 75, 71, 69, 72, 76, 73]));`
          }
        }
      ]
    },
    {
      name: "Prefix Sum + Hash Map (O(n) Time, O(n) Space)",
      keywords: ["prefix", "subarray", "sum", "balanced", "range sum"],
      topics: ["Prefix Sum", "Hash Table"],
      approachSteps: (q) => [
        {
          title: "1. Brute Force \u2014 O(n\xB2) Time, O(1) Space",
          detail: `Compute all subarray aggregates directly for "${q.t}".`
        },
        {
          title: "2. Running Prefix + Frequency/Index Map \u2014 O(n) Time, O(n) Space",
          detail: "Maintain prefix state and query seen.get(prefix - target) in O(1) per element."
        },
        {
          title: "3. O(1) Space Alternative",
          detail: "If only range queries on a static array or strictly positive monotonic constraints are needed, reuse input in-place or use a two-pointer window."
        }
      ],
      hints: (q) => [
        `Express the target property of "${q.t}" as a difference between two prefix states P[r] and P[l - 1].`,
        "Seed the HashMap with the empty prefix state (prefix = 0 at index -1 or count = 1).",
        "Query the map before updating it so zero-length subarrays are not miscounted."
      ],
      complexities: [
        { approach: "Nested Subarray Scan", time: "O(n\xB2)", space: "O(1)", notes: "Constant memory, quadratic time" },
        { approach: "Prefix + HashMap (Optimal)", time: "O(n)", space: "O(n)", notes: "Single pass linear time" }
      ],
      solutions: [
        {
          title: "HashMap Frequency/Index Lookup \u2014 O(n) Time, O(n) Space",
          time: "O(n)",
          space: "O(n)",
          explanation: "Tracks seen states in a HashMap for O(n) linear pass.",
          code: {
            java: `// Time: O(n) | Space: O(n)
import java.util.*;

public class Main {
    public static int maxEqualZeroOneLen(int[] nums) {
        Map<Integer, Integer> firstIdx = new HashMap<>();
        firstIdx.put(0, -1);
        int prefix = 0, best = 0;
        for (int i = 0; i < nums.length; i++) {
            prefix += (nums[i] == 1 ? 1 : -1);
            if (firstIdx.containsKey(prefix)) {
                best = Math.max(best, i - firstIdx.get(prefix));
            } else {
                firstIdx.put(prefix, i);
            }
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println(maxEqualZeroOneLen(new int[]{0, 1, 0, 1}));
    }
}`,
            python: `# Time: O(n) | Space: O(n)
def max_equal_len(nums: list[int]) -> int:
    first = {0: -1}
    prefix = best = 0
    for i, x in enumerate(nums):
        prefix += 1 if x == 1 else -1
        if prefix in first:
            best = max(best, i - first[prefix])
        else:
            first[prefix] = i
    return best

print(max_equal_len([0, 1, 0, 1]))`,
            cpp: `// Time: O(n) | Space: O(n)
#include <algorithm>
#include <iostream>
#include <unordered_map>
#include <vector>
using namespace std;

int maxEqualLen(const vector<int>& nums) {
    unordered_map<int, int> first{{0, -1}};
    int prefix = 0, best = 0;
    for (int i = 0; i < (int)nums.size(); ++i) {
        prefix += (nums[i] == 1 ? 1 : -1);
        if (auto it = first.find(prefix); it != first.end()) best = max(best, i - it->second);
        else first[prefix] = i;
    }
    return best;
}

int main() {
    cout << maxEqualLen({0, 1, 0, 1}) << "\\n";
}`,
            javascript: `// Time: O(n) | Space: O(n)
function maxEqualLen(nums) {
  const first = new Map([[0, -1]]);
  let prefix = 0, best = 0;
  for (let i = 0; i < nums.length; i++) {
    prefix += nums[i] === 1 ? 1 : -1;
    if (first.has(prefix)) best = Math.max(best, i - first.get(prefix));
    else first.set(prefix, i);
  }
  return best;
}

console.log(maxEqualLen([0, 1, 0, 1]));`
          }
        }
      ]
    },
    {
      name: "Binary Search (Logarithmic Search / Answer Space)",
      keywords: ["binary", "rotated", "peak", "kth", "minimum capacity", "minimize maximum"],
      topics: ["Binary Search"],
      approachSteps: (q) => [
        {
          title: "1. Linear Scan \u2014 O(n) Time, O(1) Space",
          detail: `Scan every candidate index or answer value sequentially for "${q.t}".`
        },
        {
          title: "2. Monotonic Predicate \u2014 O(log n) or O(n log R) Time, O(1) Space",
          detail: "Identify a boolean check feasible(mid) that flips from false to true (or vice versa) monotonically and halve the search interval."
        },
        {
          title: "3. Overflow-Safe Mid & Termination",
          detail: "Use mid = lo + (hi - lo) / 2 and verify lo < hi vs lo <= hi to avoid infinite loops."
        }
      ],
      hints: (q) => [
        `Ask whether the search space in "${q.t}" is ordered or whether feasible(x) is monotonic.`,
        "Binary search directly uses O(1) extra space and cuts linear scan O(n) down to O(log n) (or O(n log R) for answer-space search).",
        "Watch boundary updates: when keeping mid as a valid candidate, set hi = mid with while (lo < hi)."
      ],
      complexities: [
        { approach: "Linear Scan", time: "O(n)", space: "O(1)", notes: "Checks candidates sequentially" },
        { approach: "Binary Search (Optimal)", time: "O(log n)", space: "O(1)", notes: "O(n log R) when validating an answer predicate" }
      ],
      solutions: [
        {
          title: "Lower-Bound Binary Search \u2014 O(log n) Time, O(1) Space",
          time: "O(log n)",
          space: "O(1)",
          explanation: "Halves the search bounds with zero auxiliary memory.",
          code: {
            java: `// Time: O(log n) | Space: O(1)
public class Main {
    public static int lowerBound(int[] nums, int target) {
        int lo = 0, hi = nums.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] >= target) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    public static void main(String[] args) {
        System.out.println(lowerBound(new int[]{1, 3, 5, 7, 9}, 6));
    }
}`,
            python: `# Time: O(log n) | Space: O(1)
def lower_bound(nums: list[int], target: int) -> int:
    lo, hi = 0, len(nums)
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] >= target:
            hi = mid
        else:
            lo = mid + 1
    return lo

print(lower_bound([1, 3, 5, 7, 9], 6))`,
            cpp: `// Time: O(log n) | Space: O(1)
#include <iostream>
#include <vector>
using namespace std;

int lowerBound(const vector<int>& nums, int target) {
    int lo = 0, hi = (int)nums.size();
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (nums[mid] >= target) hi = mid;
        else lo = mid + 1;
    }
    return lo;
}

int main() {
    cout << lowerBound({1, 3, 5, 7, 9}, 6) << "\\n";
}`,
            javascript: `// Time: O(log n) | Space: O(1)
function lowerBound(nums, target) {
  let lo = 0, hi = nums.length;
  while (lo < hi) {
    const mid = lo + ((hi - lo) >> 1);
    if (nums[mid] >= target) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

console.log(lowerBound([1, 3, 5, 7, 9], 6));`
          }
        }
      ]
    },
    {
      name: "Graph Traversal (BFS / DFS / Topological / Union-Find)",
      keywords: ["graph", "island", "course", "path", "connected", "cycle", "tree", "maze"],
      topics: ["Graph", "Breadth First Search", "Depth First Search", "Topological Sort", "Union Find", "Shortest Path", "Tree"],
      approachSteps: (q) => [
        {
          title: "1. Model Nodes, Edges & Directionality",
          detail: `Represent entities in "${q.t}" as adjacency lists adj[u] (O(V + E) space).`
        },
        {
          title: "2. Choose BFS vs. DFS vs. Topological Sort",
          detail: "Use BFS (Queue) for shortest unweighted distance / level order; DFS for connectivity/cycles; Kahn BFS (indegree[]) for dependency ordering."
        },
        {
          title: "3. O(V + E) Time & Space Bounds",
          detail: "Mark visited WHEN ENQUEUING (not on dequeue) so no node is pushed twice; for grids, mutating grid[r][c] in-place avoids a separate visited[][] matrix."
        }
      ],
      hints: (q) => [
        `Identify what the nodes and edges represent in "${q.t}" and whether edges are directed or weighted.`,
        "Using BFS with an explicit visited set/array visits each node and edge once: O(V + E) time, O(V) space.",
        "For 2D grid problems, marking visited cells in-place drops auxiliary visited-grid space (though recursion/queue still uses O(V) worst-case)."
      ],
      complexities: [
        { approach: "Adjacency List + BFS/DFS", time: "O(V + E)", space: "O(V + E)", notes: "Optimal linear graph traversal" },
        { approach: "Grid In-Place Mark + BFS", time: "O(R\xB7C)", space: "O(min(R, C))\u2013O(R\xB7C)", notes: "Avoids separate visited[][] allocation" }
      ],
      solutions: [
        {
          title: "Adjacency-List BFS Shortest Steps \u2014 O(V + E) Time, O(V + E) Space",
          time: "O(V + E)",
          space: "O(V + E)",
          explanation: "Standard level-order BFS marking visited upon enqueue to prevent duplicate work.",
          code: {
            java: `// Time: O(V + E) | Space: O(V + E)
import java.util.*;

public class Main {
    public static int shortestPath(int n, int[][] edges, int src, int dst) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) {
            adj.get(e[0]).add(e[1]);
            adj.get(e[1]).add(e[0]);
        }
        int[] dist = new int[n];
        Arrays.fill(dist, -1);
        Deque<Integer> q = new ArrayDeque<>();
        dist[src] = 0;
        q.offer(src);
        while (!q.isEmpty()) {
            int u = q.poll();
            if (u == dst) return dist[u];
            for (int v : adj.get(u)) {
                if (dist[v] == -1) {
                    dist[v] = dist[u] + 1;
                    q.offer(v);
                }
            }
        }
        return -1;
    }

    public static void main(String[] args) {
        System.out.println(shortestPath(4, new int[][]{{0,1},{1,2},{2,3},{0,3}}, 0, 2));
    }
}`,
            python: `# Time: O(V + E) | Space: O(V + E)
from collections import deque

def shortest_path(n: int, edges: list[tuple[int, int]], src: int, dst: int) -> int:
    adj = [[] for _ in range(n)]
    for u, v in edges:
        adj[u].append(v)
        adj[v].append(u)
    dist = [-1] * n
    dist[src] = 0
    q = deque([src])
    while q:
        u = q.popleft()
        if u == dst:
            return dist[u]
        for v in adj[u]:
            if dist[v] == -1:
                dist[v] = dist[u] + 1
                q.append(v)
    return -1

print(shortest_path(4, [(0, 1), (1, 2), (2, 3), (0, 3)], 0, 2))`,
            cpp: `// Time: O(V + E) | Space: O(V + E)
#include <iostream>
#include <queue>
#include <vector>
using namespace std;

int shortestPath(int n, const vector<pair<int, int>>& edges, int src, int dst) {
    vector<vector<int>> adj(n);
    for (auto [u, v] : edges) { adj[u].push_back(v); adj[v].push_back(u); }
    vector<int> dist(n, -1);
    queue<int> q;
    dist[src] = 0;
    q.push(src);
    while (!q.empty()) {
        int u = q.front(); q.pop();
        if (u == dst) return dist[u];
        for (int v : adj[u]) if (dist[v] == -1) { dist[v] = dist[u] + 1; q.push(v); }
    }
    return -1;
}

int main() {
    cout << shortestPath(4, {{0,1},{1,2},{2,3},{0,3}}, 0, 2) << "\\n";
}`,
            javascript: `// Time: O(V + E) | Space: O(V + E)
function shortestPath(n, edges, src, dst) {
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) { adj[u].push(v); adj[v].push(u); }
  const dist = new Int32Array(n).fill(-1);
  const q = [src];
  dist[src] = 0;
  for (let head = 0; head < q.length; head++) {
    const u = q[head];
    if (u === dst) return dist[u];
    for (const v of adj[u]) {
      if (dist[v] === -1) { dist[v] = dist[u] + 1; q.push(v); }
    }
  }
  return -1;
}

console.log(shortestPath(4, [[0,1],[1,2],[2,3],[0,3]], 0, 2));`
          }
        }
      ]
    }
  ];
  function pickPatternPreset(q) {
    const titleLower = q.t.toLowerCase();
    for (const preset of PATTERN_PRESETS) {
      if (q.topics.some((t) => preset.topics.includes(t))) return preset;
    }
    for (const preset of PATTERN_PRESETS) {
      if (preset.keywords.some((kw) => titleLower.includes(kw))) return preset;
    }
    return {
      name: `${q.topics[0] ?? "Linear Scan"} Pattern (O(n) Time)`,
      keywords: [],
      topics: [],
      approachSteps: (item) => [
        {
          title: "1. Clarify Inputs & Constraints",
          detail: `Restate types, size bounds (n), and edge cases (empty, single item, duplicates) for "${item.t}".`
        },
        {
          title: "2. Brute-Force Baseline \u2014 O(n\xB2) Time, O(1) Space",
          detail: "Establish a clean baseline solution first so correctness is indisputable."
        },
        {
          title: "3. Optimize to O(n) Time (or O(n log n) if Sorting)",
          detail: `Eliminate repeated scanning using ${item.topics[0] ?? "a single-pass state/hash lookup"} (O(n) space) or in-place state compression (O(1) space).`
        },
        {
          title: "4. Dry-Run Edge Cases",
          detail: "Trace boundaries (0, 1, duplicates, sorted/reverse-sorted) and verify complexity."
        }
      ],
      hints: (item) => [
        `Focus on what repeated work the brute-force approach does in "${item.t}".`,
        `Track ${item.topics.length ? item.topics.slice(0, 2).join(" + ") : "a single-pass running summary"} so each element is processed once in O(n) time.`,
        "Compare whether you need an O(n) auxiliary lookup structure or can fold state into O(1) scalar variables."
      ],
      complexities: [
        { approach: "Brute Force", time: "O(n\xB2)", space: "O(1)", notes: "Nested iteration baseline" },
        { approach: "Hash / Auxiliary State", time: "O(n)", space: "O(n)", notes: "O(1) per-element lookup" },
        { approach: "In-Place / Running Aggregate", time: "O(n)", space: "O(1)", notes: "When order/aggregate fits in scalars" }
      ],
      solutions: [
        {
          title: "Single-Pass O(n) Time \u2014 O(n) Lookup vs. O(1) Aggregate",
          time: "O(n)",
          space: "O(1) (aggregate) / O(n) (frequency map)",
          explanation: "Shows both O(1)-space single-pass tracking and O(n)-space frequency counting.",
          code: {
            java: `// Time: O(n) | Space: O(1) running aggregate (or O(n) with HashMap)
import java.util.*;

public class Main {
    // O(n) time, O(1) space single-pass invariant
    public static int maxStreak(int[] nums) {
        int cur = 0, best = 0;
        for (int x : nums) {
            cur = x > 0 ? cur + 1 : 0;
            best = Math.max(best, cur);
        }
        return best;
    }

    // O(n) time, O(n) space frequency map
    public static Map<Integer, Integer> counts(int[] nums) {
        Map<Integer, Integer> freq = new HashMap<>();
        for (int x : nums) freq.merge(x, 1, Integer::sum);
        return freq;
    }

    public static void main(String[] args) {
        int[] sample = {1, 2, 0, 3, 4, 5};
        System.out.println("O(1) space streak: " + maxStreak(sample));
        System.out.println("O(n) space freq: " + counts(sample));
    }
}`,
            python: `# Time: O(n) | Space: O(1) aggregate / O(n) frequency map
from collections import Counter

def max_streak(nums: list[int]) -> int:
    cur = best = 0
    for x in nums:
        cur = cur + 1 if x > 0 else 0
        best = max(best, cur)
    return best

sample = [1, 2, 0, 3, 4, 5]
print("O(1) space streak:", max_streak(sample))
print("O(n) space freq:", dict(Counter(sample)))`,
            cpp: `// Time: O(n) | Space: O(1) aggregate
#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;

int maxStreak(const vector<int>& nums) {
    int cur = 0, best = 0;
    for (int x : nums) {
        cur = x > 0 ? cur + 1 : 0;
        best = max(best, cur);
    }
    return best;
}

int main() {
    cout << maxStreak({1, 2, 0, 3, 4, 5}) << "\\n";
}`,
            javascript: `// Time: O(n) | Space: O(1) aggregate
function maxStreak(nums) {
  let cur = 0, best = 0;
  for (const x of nums) {
    cur = x > 0 ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return best;
}

console.log(maxStreak([1, 2, 0, 3, 4, 5]));`
          }
        }
      ]
    };
  }
  function buildNonCodingGuide(q) {
    if (q.f === "SQL") {
      return {
        patternName: "SQL CTE + Window Function Blueprint",
        approachSteps: [
          { title: "1. Clarify Table Grain & Joins", detail: "Check primary keys and whether LEFT JOIN is needed to retain unmatched rows." },
          { title: "2. Filter Early in CTEs", detail: "Push WHERE filters inside base CTEs before joining or windowing." },
          { title: "3. Rank / Aggregate Cleanly", detail: "Use DENSE_RANK() / ROW_NUMBER() OVER (PARTITION BY ... ORDER BY ...) for top-N per group." }
        ],
        hints: [
          "Break the query into two readable CTEs: one for filtered/aggregated rows, one for window ranking.",
          "Use COALESCE(col, 0) when aggregating nullable columns or LEFT JOIN results.",
          "Check whether ties should share rank (DENSE_RANK) or break deterministically (ROW_NUMBER)."
        ],
        complexities: [
          { approach: "Correlated Subquery", time: "O(n\xB2)", space: "O(1)", notes: "Re-scans per row; avoid on large tables" },
          { approach: "CTE + Window + Index Scan", time: "O(n log n) / O(n)", space: "O(n)", notes: "Single sort/hash pass per partition" }
        ],
        solutions: [
          {
            title: "CTE + Window Function Reference SQL (Runnable in SQLite)",
            time: "O(n log n)",
            space: "O(n)",
            explanation: "Partitions and ranks records cleanly using a CTE and window function.",
            code: {
              java: "",
              python: "",
              cpp: "",
              javascript: "",
              sql: `-- Time: O(n log n) sort per partition | Space: O(n)
WITH ranked AS (
  SELECT
    id,
    name,
    department,
    score,
    DENSE_RANK() OVER (PARTITION BY department ORDER BY score DESC) AS dept_rank
  FROM records
)
SELECT id, name, department, score, dept_rank
FROM ranked
WHERE dept_rank <= 2
ORDER BY department, dept_rank;`
            }
          }
        ]
      };
    }
    return {
      patternName: `${q.f} Structured Playbook`,
      approachSteps: [
        { title: "1. Frame Scope & Constraints", detail: `Clarify requirements, target scale/metrics, and invariants for "${q.t}".` },
        { title: "2. Establish Clean Baseline", detail: "Outline the core architecture, domain entities, or STAR Situation/Task." },
        { title: "3. Optimize Bottlenecks & Tradeoffs", detail: "Address latency, consistency, concurrency, data leakage, or quantified outcomes." }
      ],
      hints: [
        q.summary || `Identify the primary bottleneck or core domain decision in "${q.t}".`,
        `Anchor your walkthrough around: ${q.topics.slice(0, 3).join(", ") || q.f}.`,
        "State explicit tradeoffs (cost vs latency, simplicity vs extensibility, or measurable impact)."
      ],
      complexities: [
        { approach: `${q.f} Baseline`, time: q.mins ? `~${q.mins} min` : "45 min", space: "Structured", notes: "Requirements + core design" }
      ],
      solutions: []
    };
  }
  function generateProblemGuide(q) {
    if (q.f !== "Coding" && q.f !== "AI coding") {
      return buildNonCodingGuide(q);
    }
    const key = `${q.id} ${q.t}`.toLowerCase();
    for (const entry of CURATED_PROBLEMS) {
      if (entry.match(key)) return entry.guide;
    }
    const preset = pickPatternPreset(q);
    return {
      patternName: preset.name,
      approachSteps: preset.approachSteps(q),
      hints: preset.hints(q),
      complexities: preset.complexities,
      solutions: preset.solutions
    };
  }
  function mapEditorLangToSolutionKey(lang) {
    if (lang === "java8" || lang === "java17" || lang === "java21") return "java";
    if (lang === "python" || lang === "cpp" || lang === "javascript" || lang === "sql") {
      return lang;
    }
    return "java";
  }

  // ../Techno/tools/company-studio/storage.ts
  var SOLVED_KEY = "techno-company:solved:v1";
  var BOOKMARK_KEY = "techno-company:bookmarks:v1";
  var NOTES_KEY = "techno-company:notes:v1";
  var DRAFTS_KEY = "techno-company:drafts:v1";
  var THEME_KEY = "color-scheme";
  function readJsonArray(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
    } catch {
      return [];
    }
  }
  function readJsonRecord(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return {};
      }
      const out = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string" && v.trim().length > 0) {
          out[k] = v;
        }
      }
      return out;
    } catch {
      return {};
    }
  }
  function readDraftsRecord() {
    try {
      const raw = localStorage.getItem(DRAFTS_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return {};
      }
      const out = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (v && typeof v === "object" && "lang" in v && "code" in v && typeof v.lang === "string" && typeof v.code === "string") {
          out[k] = v;
        }
      }
      return out;
    } catch {
      return {};
    }
  }
  function loadProgressState() {
    return {
      solvedIds: new Set(readJsonArray(SOLVED_KEY)),
      bookmarkedIds: new Set(readJsonArray(BOOKMARK_KEY)),
      notesById: readJsonRecord(NOTES_KEY),
      draftsById: readDraftsRecord()
    };
  }
  function saveSolvedIds(ids) {
    try {
      localStorage.setItem(SOLVED_KEY, JSON.stringify([...ids]));
    } catch {
    }
  }
  function saveBookmarkedIds(ids) {
    try {
      localStorage.setItem(BOOKMARK_KEY, JSON.stringify([...ids]));
    } catch {
    }
  }
  function saveNotes(notesById) {
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(notesById));
    } catch {
    }
  }
  function saveDraft(draftsById, id, lang, code) {
    draftsById[id] = { lang, code };
    try {
      localStorage.setItem(DRAFTS_KEY, JSON.stringify(draftsById));
    } catch {
    }
  }
  function clearDraft(draftsById, id) {
    delete draftsById[id];
    try {
      localStorage.setItem(DRAFTS_KEY, JSON.stringify(draftsById));
    } catch {
    }
  }
  var TECHNO_THEME_KEY = "techno-theme";
  function getThemePreference() {
    try {
      const technoVal = localStorage.getItem(TECHNO_THEME_KEY);
      if (technoVal === "dark" || technoVal === "light") return technoVal;
      const val = localStorage.getItem(THEME_KEY);
      if (val === "dark" || val === "light") return val;
    } catch {
    }
    return "system";
  }
  function applyThemePreference(pref) {
    const meta = document.querySelector('meta[name="color-scheme"]');
    const contentValue = pref === "system" ? "light dark" : pref;
    if (meta) {
      meta.setAttribute("content", contentValue);
    }
    if (pref === "light" || pref === "dark") {
      document.documentElement.dataset.theme = pref;
    } else {
      delete document.documentElement.dataset.theme;
    }
    try {
      if (pref === "system") {
        localStorage.removeItem(THEME_KEY);
        localStorage.removeItem(TECHNO_THEME_KEY);
      } else {
        localStorage.setItem(THEME_KEY, pref);
        localStorage.setItem(TECHNO_THEME_KEY, pref);
      }
    } catch {
    }
  }

  // ../Techno/tools/company-studio/ui.ts
  var FORMAT_META = {
    Coding: {
      className: "format-badge--coding",
      icon: "</>",
      short: "Coding",
      segClass: "seg-coding"
    },
    "System design": {
      className: "format-badge--system",
      icon: "\u2B21",
      short: "SysDesign",
      segClass: "seg-system"
    },
    "Low-level design": {
      className: "format-badge--lld",
      icon: "\u25C8",
      short: "LLD",
      segClass: "seg-lld"
    },
    "AI coding": {
      className: "format-badge--ai",
      icon: "\u26A1",
      short: "AI Coding",
      segClass: "seg-ai"
    },
    SQL: {
      className: "format-badge--sql",
      icon: "\u229E",
      short: "SQL",
      segClass: "seg-sql"
    },
    "ML Modeling": {
      className: "format-badge--ml",
      icon: "\u{1F9EA}",
      short: "ML",
      segClass: "seg-ml"
    },
    Behavioral: {
      className: "format-badge--behavioral",
      icon: "\u{1F4AC}",
      short: "Behavioral",
      segClass: "seg-behavioral"
    }
  };
  function getCompanyLogoUrl(domain, size = 64) {
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=${size}`;
  }
  function createCompanyAvatar(name, domain, variant = "tile") {
    if (variant === "chip") {
      const wrap = document.createElement("span");
      wrap.className = "company-logo-mini";
      wrap.setAttribute("aria-hidden", "true");
      if (!domain) {
        wrap.classList.add("company-logo-mini--mono");
        wrap.style.setProperty("--hue", String(getCompanyAccentHue(name)));
        wrap.textContent = getCompanyMonogram(name).slice(0, 1);
        return wrap;
      }
      const img2 = document.createElement("img");
      img2.src = getCompanyLogoUrl(domain, 32);
      img2.width = 14;
      img2.height = 14;
      img2.alt = "";
      img2.loading = "lazy";
      img2.decoding = "async";
      img2.referrerPolicy = "no-referrer";
      img2.addEventListener("error", () => {
        wrap.replaceChildren();
        wrap.classList.add("company-logo-mini--mono");
        wrap.style.setProperty("--hue", String(getCompanyAccentHue(name)));
        wrap.textContent = getCompanyMonogram(name).slice(0, 1);
      });
      wrap.append(img2);
      return wrap;
    }
    const monogram = document.createElement("div");
    monogram.className = "monogram";
    monogram.style.setProperty("--hue", String(getCompanyAccentHue(name)));
    monogram.setAttribute("aria-hidden", "true");
    monogram.textContent = getCompanyMonogram(name);
    if (!domain) {
      return monogram;
    }
    const frame = document.createElement("div");
    frame.className = "company-logo-frame";
    frame.setAttribute("aria-hidden", "true");
    const img = document.createElement("img");
    img.className = "company-logo-img";
    img.src = getCompanyLogoUrl(domain, 64);
    img.width = 30;
    img.height = 30;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => {
      frame.replaceWith(monogram);
    });
    frame.append(img);
    return frame;
  }
  function createFormatBadge(format) {
    const meta = FORMAT_META[format];
    const badge = document.createElement("span");
    badge.className = `format-badge ${meta.className}`;
    const icon = document.createElement("span");
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = meta.icon;
    const label = document.createElement("span");
    label.textContent = format;
    badge.append(icon, label);
    return badge;
  }
  function createDifficultyBadge(diff) {
    if (!diff) return null;
    const badge = document.createElement("span");
    badge.className = `diff-badge ${getDifficultyClass(diff)}`;
    badge.textContent = diff;
    return badge;
  }
  function createSightingsMeter(sightings) {
    const wrap = document.createElement("span");
    wrap.className = "sightings-cell";
    const level = sightings >= 10 ? 3 : sightings >= 3 ? 2 : 1;
    const bars = document.createElement("span");
    bars.className = "signal-bars";
    bars.setAttribute("aria-hidden", "true");
    for (let i = 1; i <= 3; i++) {
      const bar = document.createElement("span");
      bar.className = i <= level ? "signal-bar is-active" : "signal-bar";
      bars.append(bar);
    }
    const num = document.createElement("span");
    num.textContent = String(sightings);
    wrap.title = `Reported ${sightings} ${sightings === 1 ? "time" : "times"}`;
    wrap.append(bars, num);
    return wrap;
  }
  function createFreshnessElement(badge, dateText) {
    const wrap = document.createElement("span");
    wrap.className = "date-cell";
    if (badge === "hot") {
      const tag = document.createElement("span");
      tag.className = "fresh-tag fresh-tag--hot";
      tag.textContent = "\u{1F525} HOT";
      wrap.append(tag);
    } else if (badge === "new") {
      const tag = document.createElement("span");
      tag.className = "fresh-tag fresh-tag--new";
      tag.textContent = "\u{1F195} NEW";
      wrap.append(tag);
    }
    const time = document.createElement("time");
    time.textContent = dateText;
    wrap.append(time);
    return wrap;
  }
  function renderCompanyDossier(container, company, companyQuestions, progress, activeFormat, onSelectFormat, onClearCompany) {
    container.replaceChildren();
    container.hidden = false;
    const top = document.createElement("div");
    top.className = "dossier-top";
    const identity = document.createElement("div");
    identity.className = "dossier-identity";
    const avatar = createCompanyAvatar(company.name, company.domain, "tile");
    const titleWrap = document.createElement("div");
    const h2 = document.createElement("h2");
    h2.className = "dossier-name";
    h2.textContent = company.name;
    const meta = document.createElement("div");
    meta.className = "dossier-meta";
    const totalSpan = document.createElement("span");
    totalSpan.textContent = `${company.total.toLocaleString()} ${company.total === 1 ? "question" : "questions"}`;
    meta.append(totalSpan);
    if (company.hot > 0) {
      const hotSpan = document.createElement("span");
      hotSpan.textContent = `\u{1F525} ${company.hot} hot (\u226414d)`;
      meta.append(hotSpan);
    }
    if (company.roles.length > 0) {
      const roleSpan = document.createElement("span");
      roleSpan.textContent = `Roles: ${company.roles.slice(0, 3).join(", ")}`;
      meta.append(roleSpan);
    }
    if (company.domain) {
      const domainSpan = document.createElement("span");
      domainSpan.className = "dossier-domain-tag";
      domainSpan.textContent = company.domain;
      meta.append(domainSpan);
    }
    titleWrap.append(h2, meta);
    identity.append(avatar, titleWrap);
    const actions = document.createElement("div");
    actions.className = "dossier-actions";
    const solvedInCompany = companyQuestions.filter(
      (q) => progress.solvedIds.has(q.id)
    ).length;
    const meterWrap = document.createElement("div");
    meterWrap.className = "progress-meter-wrap";
    const meterLabel = document.createElement("span");
    meterLabel.textContent = `${solvedInCompany} / ${companyQuestions.length} SOLVED`;
    const meter = document.createElement("progress");
    meter.className = "progress-meter";
    meter.max = Math.max(1, companyQuestions.length);
    meter.value = solvedInCompany;
    meter.setAttribute(
      "aria-label",
      `Solved ${solvedInCompany} of ${companyQuestions.length} ${company.name} questions`
    );
    meterWrap.append(meterLabel, meter);
    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "btn-ghost";
    clearBtn.textContent = "\xD7 Clear Company";
    clearBtn.addEventListener("click", onClearCompany);
    actions.append(meterWrap, clearBtn);
    top.append(identity, actions);
    const breakdown = document.createElement("div");
    breakdown.className = "format-bar";
    for (const fmt of PRACTICE_FORMATS) {
      const count = company.formats[fmt] ?? 0;
      if (count === 0) continue;
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "company-chip";
      pill.setAttribute("aria-pressed", String(activeFormat === fmt));
      pill.addEventListener("click", () => {
        onSelectFormat(activeFormat === fmt ? "ALL" : fmt);
      });
      const label = document.createElement("span");
      label.textContent = fmt;
      const countEl = document.createElement("span");
      countEl.className = "chip-count";
      countEl.textContent = count.toLocaleString();
      pill.append(label, countEl);
      breakdown.append(pill);
    }
    container.append(top, breakdown);
  }
  function buildQuestionRow(q, progress, callbacks) {
    const tr = document.createElement("tr");
    tr.dataset.id = q.id;
    const isSolved = progress.solvedIds.has(q.id);
    const isBookmarked = progress.bookmarkedIds.has(q.id);
    const hasNote = Boolean(progress.notesById[q.id]);
    const hasDraft = Boolean(progress.draftsById[q.id]);
    if (isSolved) tr.classList.add("is-solved");
    const tdState = document.createElement("td");
    tdState.className = "col-status";
    const controls = document.createElement("div");
    controls.className = "row-controls";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.className = "solve-checkbox";
    cb.checked = isSolved;
    cb.setAttribute("aria-label", `Mark "${q.t}" as solved`);
    cb.addEventListener("change", () => callbacks.onToggleSolved(q.id, cb.checked));
    const star = document.createElement("button");
    star.type = "button";
    star.className = "bookmark-btn";
    star.setAttribute("aria-pressed", String(isBookmarked));
    star.setAttribute("aria-label", `Bookmark "${q.t}"`);
    star.textContent = isBookmarked ? "\u2605" : "\u2606";
    star.addEventListener("click", () => callbacks.onToggleBookmark(q.id));
    controls.append(cb, star);
    tdState.append(controls);
    const tdCompany = document.createElement("td");
    tdCompany.dataset.value = q.c[0] ?? "";
    tdCompany.append(
      createCompanyChipsList(
        q.c,
        2,
        callbacks.resolveDomain,
        callbacks.onSelectCompany
      )
    );
    const tdTitle = document.createElement("td");
    tdTitle.dataset.value = q.t;
    const titleWrap = document.createElement("div");
    titleWrap.className = "problem-cell";
    const titleBtn = document.createElement("button");
    titleBtn.type = "button";
    titleBtn.className = "question-title-btn";
    titleBtn.textContent = q.t;
    titleBtn.addEventListener("click", () => callbacks.onOpenQuestion(q));
    titleWrap.append(titleBtn);
    const subMeta = document.createElement("div");
    subMeta.className = "problem-submeta";
    const diffEl = createDifficultyBadge(q.diff);
    if (diffEl) subMeta.append(diffEl);
    for (const topic of q.topics.slice(0, 3)) {
      const topicBtn = document.createElement("button");
      topicBtn.type = "button";
      topicBtn.className = "topic-chip";
      topicBtn.textContent = topic;
      topicBtn.title = `Filter by topic: ${topic}`;
      topicBtn.addEventListener("click", () => callbacks.onSelectTopic(topic));
      subMeta.append(topicBtn);
    }
    if (q.topics.length > 3) {
      const moreT = document.createElement("span");
      moreT.className = "more-companies-tag";
      moreT.textContent = `+${q.topics.length - 3}`;
      moreT.title = q.topics.slice(3).join(", ");
      subMeta.append(moreT);
    }
    if (hasNote || hasDraft) {
      const savedTag = document.createElement("span");
      savedTag.className = "note-indicator";
      savedTag.textContent = hasDraft ? "DRAFT" : "NOTE";
      subMeta.append(savedTag);
    }
    if (subMeta.childElementCount > 0) {
      titleWrap.append(subMeta);
    }
    tdTitle.append(titleWrap);
    const tdStage = document.createElement("td");
    tdStage.className = "col-stage";
    tdStage.append(createStageList(q.stages, q.emp));
    const tdFormat = document.createElement("td");
    tdFormat.dataset.value = q.f;
    tdFormat.append(createFormatBadge(q.f));
    const tdSightings = document.createElement("td");
    tdSightings.dataset.value = String(q.sightings);
    tdSightings.append(createSightingsMeter(q.sightings));
    const tdUpdated = document.createElement("td");
    tdUpdated.dataset.value = String(q.ts);
    tdUpdated.append(createFreshnessElement(q.b, q.d));
    const tdAction = document.createElement("td");
    tdAction.className = "col-action";
    const practiceBtn = document.createElement("button");
    practiceBtn.type = "button";
    practiceBtn.className = "practice-btn";
    practiceBtn.textContent = "Practice \u2192";
    practiceBtn.setAttribute("aria-label", `Open ${q.t} in local Practice Studio`);
    practiceBtn.addEventListener("click", () => callbacks.onOpenQuestion(q));
    tdAction.append(practiceBtn);
    tr.append(
      tdState,
      tdCompany,
      tdTitle,
      tdStage,
      tdFormat,
      tdSightings,
      tdUpdated,
      tdAction
    );
    return tr;
  }
  function buildQuestionCard(q, progress, callbacks) {
    const card = document.createElement("article");
    card.className = "q-card";
    const isSolved = progress.solvedIds.has(q.id);
    const isBookmarked = progress.bookmarkedIds.has(q.id);
    if (isSolved) card.classList.add("is-solved");
    const top = document.createElement("div");
    top.className = "q-card-top";
    const topLeft = document.createElement("div");
    topLeft.className = "q-card-badges";
    topLeft.append(createFormatBadge(q.f));
    const diffEl = createDifficultyBadge(q.diff);
    if (diffEl) topLeft.append(diffEl);
    top.append(topLeft, createSightingsMeter(q.sightings));
    const titleBtn = document.createElement("button");
    titleBtn.type = "button";
    titleBtn.className = "question-title-btn";
    titleBtn.textContent = q.t;
    titleBtn.addEventListener("click", () => callbacks.onOpenQuestion(q));
    const mid = document.createElement("div");
    mid.className = "q-card-mid";
    mid.append(
      createCompanyChipsList(
        q.c,
        3,
        callbacks.resolveDomain,
        callbacks.onSelectCompany
      )
    );
    if (q.topics.length > 0 || q.stages.length > 0) {
      const tags = document.createElement("div");
      tags.className = "problem-submeta";
      for (const s of q.stages) {
        const sp = document.createElement("span");
        sp.className = "stage-pill";
        sp.textContent = s;
        tags.append(sp);
      }
      for (const t of q.topics.slice(0, 3)) {
        const tb = document.createElement("button");
        tb.type = "button";
        tb.className = "topic-chip";
        tb.textContent = t;
        tb.addEventListener("click", () => callbacks.onSelectTopic(t));
        tags.append(tb);
      }
      mid.append(tags);
    }
    const footer = document.createElement("div");
    footer.className = "q-card-footer";
    const controls = document.createElement("div");
    controls.className = "row-controls";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.className = "solve-checkbox";
    cb.checked = isSolved;
    cb.setAttribute("aria-label", `Mark "${q.t}" as solved`);
    cb.addEventListener("change", () => callbacks.onToggleSolved(q.id, cb.checked));
    const star = document.createElement("button");
    star.type = "button";
    star.className = "bookmark-btn";
    star.setAttribute("aria-pressed", String(isBookmarked));
    star.setAttribute("aria-label", `Bookmark "${q.t}"`);
    star.textContent = isBookmarked ? "\u2605" : "\u2606";
    star.addEventListener("click", () => callbacks.onToggleBookmark(q.id));
    controls.append(cb, star, createFreshnessElement(q.b, q.d));
    const practiceBtn = document.createElement("button");
    practiceBtn.type = "button";
    practiceBtn.className = "practice-btn";
    practiceBtn.textContent = "Practice \u2192";
    practiceBtn.addEventListener("click", () => callbacks.onOpenQuestion(q));
    footer.append(controls, practiceBtn);
    card.append(top, titleBtn, mid, footer);
    return card;
  }
  function createStageList(stages, emp) {
    const wrap = document.createElement("div");
    wrap.className = "stage-cell";
    if (stages.length > 0) {
      const row = document.createElement("div");
      row.className = "stage-pills";
      for (const stage of stages) {
        const pill = document.createElement("span");
        pill.className = stage === "OA" ? "stage-pill stage-pill--oa" : stage === "Phone Screen" ? "stage-pill stage-pill--phone" : "stage-pill stage-pill--onsite";
        pill.textContent = stage;
        row.append(pill);
      }
      wrap.append(row);
    } else {
      const dash = document.createElement("span");
      dash.className = "mono-label";
      dash.textContent = "\u2014";
      wrap.append(dash);
    }
    if (emp.length > 0) {
      const sub = document.createElement("div");
      sub.className = "emp-sub";
      sub.textContent = emp.join(" \xB7 ");
      wrap.append(sub);
    }
    return wrap;
  }
  function createCompanyChipsList(companies, maxVisible, resolveDomain, onSelectCompany) {
    const wrap = document.createElement("div");
    wrap.className = "company-cell-list";
    const visible = companies.slice(0, maxVisible);
    for (const comp of visible) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "inline-company-btn";
      btn.title = `Filter questions by ${comp}`;
      btn.addEventListener("click", () => onSelectCompany(comp));
      const avatar = createCompanyAvatar(comp, resolveDomain(comp), "chip");
      const nameSpan = document.createElement("span");
      nameSpan.className = "inline-company-name";
      nameSpan.textContent = comp;
      btn.append(avatar, nameSpan);
      wrap.append(btn);
    }
    if (companies.length > maxVisible) {
      const more = document.createElement("span");
      more.className = "more-companies-tag";
      more.textContent = `+${companies.length - maxVisible}`;
      more.title = companies.slice(maxVisible).join(", ");
      wrap.append(more);
    }
    return wrap;
  }
  function buildCompanyCard(comp, solvedCount, onSelect) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "company-card";
    btn.addEventListener("click", () => onSelect(comp.name));
    const head = document.createElement("div");
    head.className = "company-card-head";
    const avatar = createCompanyAvatar(comp.name, comp.domain, "tile");
    const titleWrap = document.createElement("div");
    titleWrap.className = "company-card-title-wrap";
    const nameEl = document.createElement("div");
    nameEl.className = "company-card-name";
    nameEl.textContent = comp.name;
    const domainEl = document.createElement("div");
    domainEl.className = "company-card-domain";
    domainEl.textContent = comp.domain ?? "tech-company";
    titleWrap.append(nameEl, domainEl);
    head.append(avatar, titleWrap);
    const stats = document.createElement("div");
    stats.className = "company-card-stats";
    const totalEl = document.createElement("span");
    totalEl.textContent = `${comp.total.toLocaleString()} ${comp.total === 1 ? "question" : "questions"}`;
    const rightStat = document.createElement("span");
    if (solvedCount > 0) {
      rightStat.textContent = `${solvedCount}/${comp.total} solved`;
    } else if (comp.hot > 0) {
      rightStat.textContent = `\u{1F525} ${comp.hot} hot`;
    } else if (comp.new > 0) {
      rightStat.textContent = `\u{1F195} ${comp.new} recent`;
    } else {
      rightStat.textContent = "Explore \u2192";
    }
    stats.append(totalEl, rightStat);
    const bar = document.createElement("div");
    bar.className = "format-bar-mini";
    bar.setAttribute("aria-hidden", "true");
    for (const fmt of PRACTICE_FORMATS) {
      const count = comp.formats[fmt] ?? 0;
      if (count === 0) continue;
      const seg = document.createElement("div");
      seg.className = FORMAT_META[fmt].segClass;
      seg.style.flexGrow = String(count);
      bar.append(seg);
    }
    const tags = document.createElement("div");
    tags.className = "company-card-tags";
    for (const fmt of PRACTICE_FORMATS) {
      const count = comp.formats[fmt] ?? 0;
      if (count === 0) continue;
      const tag = document.createElement("span");
      tag.textContent = `${FORMAT_META[fmt].short} ${count}`;
      tags.append(tag);
    }
    btn.append(head, stats, bar, tags);
    return btn;
  }

  // ../Techno/tools/company-studio/main.ts
  var state = {
    payload: null,
    companyByLower: /* @__PURE__ */ new Map(),
    view: "questions",
    layout: "table",
    page: 1,
    pageSize: 50,
    criteria: {
      company: null,
      format: "ALL",
      roles: [],
      stage: "ALL",
      difficulty: "ALL",
      employment: "ALL",
      topic: "ALL",
      minSightings: 1,
      freshness: "all",
      progress: "all",
      query: "",
      sortBy: "updated",
      sortDir: "descending"
    },
    dirQuery: "",
    dirRole: "ALL",
    dirFormat: "ALL",
    dirSort: "count",
    progress: loadProgressState(),
    filteredList: [],
    activeDialogQuestion: null,
    timerSeconds: 0,
    timerHandle: null
  };
  var els = {
    statTotalQuestions: document.getElementById("stat-total-questions"),
    statTotalCompanies: document.getElementById("stat-total-companies"),
    statSolvedCount: document.getElementById("stat-solved-count"),
    btnCompanyCount: document.getElementById("btn-company-count"),
    brandReset: document.getElementById("brand-reset"),
    navQuestions: document.getElementById("nav-questions"),
    navCompanies: document.getElementById("nav-companies"),
    questionsView: document.getElementById("questions-view"),
    companiesView: document.getElementById("companies-view"),
    companyJumpInput: document.getElementById("company-jump-input"),
    companyDatalist: document.getElementById("company-datalist"),
    openAllCompaniesBtn: document.getElementById("open-all-companies-btn"),
    companyRibbon: document.getElementById("company-ribbon"),
    companyDossier: document.getElementById("company-dossier"),
    questionSearch: document.getElementById("question-search"),
    roleFilterLabel: document.getElementById("role-filter-label"),
    roleCheckboxList: document.getElementById("role-checkbox-list"),
    clearRolesBtn: document.getElementById("clear-roles-btn"),
    stageFilter: document.getElementById("stage-filter"),
    difficultyFilter: document.getElementById("difficulty-filter"),
    topicFilter: document.getElementById("topic-filter"),
    moreFiltersBadge: document.getElementById("more-filters-badge"),
    clearMoreFiltersBtn: document.getElementById("clear-more-filters-btn"),
    employmentFilter: document.getElementById("employment-filter"),
    sightingsFilter: document.getElementById("sightings-filter"),
    freshnessFilter: document.getElementById("freshness-filter"),
    progressFilter: document.getElementById("progress-filter"),
    sortSelect: document.getElementById("sort-select"),
    layoutTableBtn: document.getElementById("layout-table-btn"),
    layoutCardsBtn: document.getElementById("layout-cards-btn"),
    resetFiltersBtn: document.getElementById("reset-filters-btn"),
    emptyResetBtn: document.getElementById("empty-reset-btn"),
    formatFilterBar: document.getElementById("format-filter-bar"),
    activeFiltersStrip: document.getElementById("active-filters-strip"),
    resultsSummary: document.getElementById("results-summary"),
    pageSizeSelect: document.getElementById("page-size-select"),
    prevPageBtn: document.getElementById("prev-page-btn"),
    nextPageBtn: document.getElementById("next-page-btn"),
    pageIndicator: document.getElementById("page-indicator"),
    loadingState: document.getElementById("loading-state"),
    emptyState: document.getElementById("empty-state"),
    tableContainer: document.getElementById("table-container"),
    table: document.getElementById("questions-table"),
    tbody: document.getElementById("questions-tbody"),
    cardsGrid: document.getElementById("cards-grid"),
    sortStatus: document.getElementById("sort-status"),
    dirSearch: document.getElementById("directory-search"),
    dirRole: document.getElementById("directory-role"),
    dirFormat: document.getElementById("directory-format"),
    dirSort: document.getElementById("directory-sort"),
    dirSummary: document.getElementById("directory-summary"),
    companyGrid: document.getElementById("company-grid"),
    dialog: document.getElementById("question-dialog"),
    qdBadges: document.getElementById("qd-badges"),
    qdTitle: document.getElementById("question-dialog-title"),
    qdDate: document.getElementById("qd-date"),
    qdSightings: document.getElementById("qd-sightings"),
    qdDuration: document.getElementById("qd-duration"),
    qdTimerDisplay: document.getElementById("qd-timer-display"),
    qdTimerToggle: document.getElementById("qd-timer-toggle"),
    qdTimerReset: document.getElementById("qd-timer-reset"),
    qdSolvedBtn: document.getElementById("qd-solved-btn"),
    qdBookmarkBtn: document.getElementById("qd-bookmark-btn"),
    tabBrief: document.getElementById("tab-brief"),
    tabApproach: document.getElementById("tab-approach"),
    tabSolution: document.getElementById("tab-solution"),
    tabNotes: document.getElementById("tab-notes"),
    panelBrief: document.getElementById("panel-brief"),
    panelApproach: document.getElementById("panel-approach"),
    panelSolution: document.getElementById("panel-solution"),
    panelNotes: document.getElementById("panel-notes"),
    qdPatternName: document.getElementById("qd-pattern-name"),
    qdApproachSteps: document.getElementById("qd-approach-steps"),
    qdHintsToggleAll: document.getElementById("qd-hints-toggle-all"),
    qdHintsList: document.getElementById("qd-hints-list"),
    qdComplexityBody: document.getElementById("qd-complexity-body"),
    qdSolutionsBlock: document.getElementById("qd-solutions-block"),
    qdSolLang: document.getElementById("qd-sol-lang"),
    qdSolutionsList: document.getElementById("qd-solutions-list"),
    qdBrief: document.getElementById("qd-brief"),
    qdCompanies: document.getElementById("qd-companies"),
    qdTopicsBlock: document.getElementById("qd-topics-block"),
    qdTopics: document.getElementById("qd-topics"),
    qdRolesBlock: document.getElementById("qd-roles-block"),
    qdRoles: document.getElementById("qd-roles"),
    qdRelatedBlock: document.getElementById("qd-related-block"),
    qdRelated: document.getElementById("qd-related"),
    qdChecklist: document.getElementById("qd-checklist"),
    qdTipsBlock: document.getElementById("qd-tips-block"),
    qdTips: document.getElementById("qd-tips"),
    qdNotes: document.getElementById("qd-notes"),
    qdNotesStatus: document.getElementById("qd-notes-status"),
    qdLangSelect: document.getElementById("qd-lang-select"),
    qdDraftStatus: document.getElementById("qd-draft-status"),
    qdResetCodeBtn: document.getElementById("qd-reset-code-btn"),
    qdCopyCodeBtn: document.getElementById("qd-copy-code-btn"),
    qdRunCodeBtn: document.getElementById("qd-run-code-btn"),
    qdCodeEditor: document.getElementById("qd-code-editor"),
    qdStdinWrap: document.getElementById("qd-stdin-wrap"),
    qdStdinInput: document.getElementById("qd-stdin-input"),
    qdConsoleEngine: document.getElementById("qd-console-engine"),
    qdClearConsoleBtn: document.getElementById("qd-clear-console-btn"),
    qdConsoleOutput: document.getElementById("qd-console-output"),
    qdPrevQBtn: document.getElementById("qd-prev-q-btn"),
    qdNextQBtn: document.getElementById("qd-next-q-btn"),
    qdCopyBtn: document.getElementById("qd-copy-btn")
  };
  function syncThemeRadios(pref) {
    const buttons = document.querySelectorAll(".theme-opt");
    for (const btn of buttons) {
      btn.setAttribute("aria-checked", String(btn.dataset.themeValue === pref));
    }
    const toggleBtn = document.querySelector("[data-theme-toggle]");
    if (toggleBtn) {
      const resolvedDark = pref === "dark" || pref === "system" && !window.matchMedia("(prefers-color-scheme: light)").matches;
      const useEl = toggleBtn.querySelector("use");
      if (useEl) {
        useEl.setAttribute("href", resolvedDark ? "#i-sun" : "#i-moon");
      }
    }
  }
  function initThemeControls() {
    const initial = getThemePreference();
    applyThemePreference(initial);
    syncThemeRadios(initial);
    document.querySelectorAll(".theme-opt").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.dataset.themeValue;
        applyThemePreference(val);
        syncThemeRadios(val);
      });
    });
    const toggleBtn = document.querySelector("[data-theme-toggle]");
    if (toggleBtn && !window.Techno) {
      toggleBtn.addEventListener("click", () => {
        const current = getThemePreference();
        const isDarkNow = current === "dark" || current === "system" && !window.matchMedia("(prefers-color-scheme: light)").matches;
        const next = isDarkNow ? "light" : "dark";
        applyThemePreference(next);
        syncThemeRadios(next);
      });
    }
    window.addEventListener("storage", (e) => {
      if (e.key === "color-scheme" || e.key === "techno-theme") {
        const next = getThemePreference();
        applyThemePreference(next);
        syncThemeRadios(next);
      }
    });
  }
  function readUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const comp = params.get("company");
    const fmt = params.get("format");
    const roles = params.get("roles");
    const stage = params.get("stage");
    const diff = params.get("diff");
    const topic = params.get("topic");
    const emp = params.get("emp");
    const q = params.get("q");
    const view = params.get("view");
    if (comp) state.criteria.company = comp;
    if (fmt && PRACTICE_FORMATS.includes(fmt)) state.criteria.format = fmt;
    if (roles) {
      state.criteria.roles = roles.split(",").map((r) => r.trim()).filter(Boolean);
    }
    if (stage) {
      state.criteria.stage = stage;
      els.stageFilter.value = stage;
    }
    if (diff && (diff === "Easy" || diff === "Medium" || diff === "Hard")) {
      state.criteria.difficulty = diff;
      els.difficultyFilter.value = diff;
    }
    if (topic) state.criteria.topic = topic;
    if (emp) {
      state.criteria.employment = emp;
      els.employmentFilter.value = emp;
    }
    if (q) {
      state.criteria.query = q;
      els.questionSearch.value = q;
    }
    if (view === "companies") state.view = "companies";
  }
  function writeUrlParams() {
    const params = new URLSearchParams();
    if (state.criteria.company) params.set("company", state.criteria.company);
    if (state.criteria.format !== "ALL") params.set("format", state.criteria.format);
    if (state.criteria.roles.length > 0) params.set("roles", state.criteria.roles.join(","));
    if (state.criteria.stage !== "ALL") params.set("stage", state.criteria.stage);
    if (state.criteria.difficulty !== "ALL") params.set("diff", state.criteria.difficulty);
    if (state.criteria.topic !== "ALL") params.set("topic", state.criteria.topic);
    if (state.criteria.employment !== "ALL") params.set("emp", state.criteria.employment);
    if (state.criteria.query.trim()) params.set("q", state.criteria.query.trim());
    if (state.view === "companies") params.set("view", "companies");
    const queryString = params.toString();
    const nextUrl = queryString ? `${window.location.pathname}?${queryString}` : window.location.pathname;
    try {
      window.history.replaceState(null, "", nextUrl);
    } catch {
    }
  }
  function setView(view) {
    state.view = view;
    const isQuestions = view === "questions";
    els.navQuestions.setAttribute("aria-pressed", String(isQuestions));
    els.navQuestions.classList.toggle("on", isQuestions);
    els.navCompanies.setAttribute("aria-pressed", String(!isQuestions));
    els.navCompanies.classList.toggle("on", !isQuestions);
    els.questionsView.hidden = !isQuestions;
    els.companiesView.hidden = isQuestions;
    writeUrlParams();
    if (!isQuestions) {
      renderDirectory();
    }
  }
  function selectCompany(companyName) {
    if (companyName) {
      const matched = state.companyByLower.get(normalizeText(companyName));
      state.criteria.company = matched ? matched.name : companyName;
      els.companyJumpInput.value = state.criteria.company;
    } else {
      state.criteria.company = null;
      els.companyJumpInput.value = "";
    }
    state.page = 1;
    if (state.view !== "questions") {
      setView("questions");
    } else {
      writeUrlParams();
    }
    renderAll();
  }
  function resetFilters() {
    state.criteria.company = null;
    state.criteria.format = "ALL";
    state.criteria.roles = [];
    state.criteria.stage = "ALL";
    state.criteria.difficulty = "ALL";
    state.criteria.employment = "ALL";
    state.criteria.topic = "ALL";
    state.criteria.minSightings = 1;
    state.criteria.freshness = "all";
    state.criteria.progress = "all";
    state.criteria.query = "";
    state.page = 1;
    els.companyJumpInput.value = "";
    els.questionSearch.value = "";
    els.stageFilter.value = "ALL";
    els.difficultyFilter.value = "ALL";
    els.topicFilter.value = "ALL";
    els.employmentFilter.value = "ALL";
    els.sightingsFilter.value = "1";
    els.freshnessFilter.value = "all";
    els.progressFilter.value = "all";
    syncRoleCheckboxes();
    writeUrlParams();
    renderAll();
  }
  function resolveCompanyDomain(name) {
    return state.companyByLower.get(normalizeText(name))?.domain ?? null;
  }
  function populateMetadataControls() {
    if (!state.payload) return;
    els.roleCheckboxList.replaceChildren();
    const roleEntries = Object.entries(state.payload.meta.roles);
    for (const [role, count] of roleEntries) {
      const label = document.createElement("label");
      label.className = "popover-option";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.value = role;
      cb.checked = state.criteria.roles.includes(role);
      cb.addEventListener("change", () => {
        if (cb.checked) {
          if (!state.criteria.roles.includes(role)) state.criteria.roles.push(role);
        } else {
          state.criteria.roles = state.criteria.roles.filter((r) => r !== role);
        }
        state.page = 1;
        writeUrlParams();
        renderAll();
      });
      const text = document.createElement("span");
      text.className = "popover-option-label";
      text.textContent = role;
      const cnt = document.createElement("span");
      cnt.className = "chip-count";
      cnt.textContent = count.toLocaleString();
      label.append(cb, text, cnt);
      els.roleCheckboxList.append(label);
      const opt = document.createElement("option");
      opt.value = role;
      opt.textContent = `${role} (${count.toLocaleString()})`;
      els.dirRole.append(opt);
    }
    const topicFrag = document.createDocumentFragment();
    for (const topic of state.payload.meta.topics) {
      const opt = document.createElement("option");
      opt.value = topic.name;
      opt.textContent = `${topic.name} (${topic.count.toLocaleString()})`;
      topicFrag.append(opt);
    }
    els.topicFilter.append(topicFrag);
    if (state.criteria.topic !== "ALL") {
      els.topicFilter.value = state.criteria.topic;
    }
    syncRoleLabel();
  }
  function syncRoleCheckboxes() {
    els.roleCheckboxList.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.checked = state.criteria.roles.includes(cb.value);
    });
    syncRoleLabel();
  }
  function syncRoleLabel() {
    const count = state.criteria.roles.length;
    if (count === 0) {
      els.roleFilterLabel.textContent = "All roles";
    } else if (count === 1) {
      els.roleFilterLabel.textContent = state.criteria.roles[0];
    } else {
      els.roleFilterLabel.textContent = `${count} roles`;
    }
  }
  function renderCompanyRibbon() {
    if (!state.payload) return;
    els.companyRibbon.replaceChildren();
    const allChip = document.createElement("button");
    allChip.type = "button";
    allChip.className = "company-chip";
    allChip.setAttribute("aria-pressed", String(state.criteria.company === null));
    const allLabel = document.createElement("span");
    allLabel.textContent = "All Companies";
    const allCount = document.createElement("span");
    allCount.className = "chip-count";
    allCount.textContent = state.payload.meta.totalQuestions.toLocaleString();
    allChip.append(allLabel, allCount);
    allChip.addEventListener("click", () => selectCompany(null));
    els.companyRibbon.append(allChip);
    const topCompanies = state.payload.companies.slice(0, 14);
    const activeLower = state.criteria.company ? normalizeText(state.criteria.company) : null;
    if (activeLower && !topCompanies.some((c) => normalizeText(c.name) === activeLower)) {
      const activeObj = state.companyByLower.get(activeLower);
      if (activeObj) {
        els.companyRibbon.append(createCompanyRibbonChip(activeObj, true));
      }
    }
    for (const comp of topCompanies) {
      const isActive = activeLower !== null && normalizeText(comp.name) === activeLower;
      els.companyRibbon.append(createCompanyRibbonChip(comp, isActive));
    }
  }
  function createCompanyRibbonChip(comp, isActive) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "company-chip";
    chip.setAttribute("aria-pressed", String(isActive));
    const avatar = createCompanyAvatar(comp.name, comp.domain, "chip");
    const label = document.createElement("span");
    label.textContent = comp.name;
    const count = document.createElement("span");
    count.className = "chip-count";
    count.textContent = comp.total.toLocaleString();
    chip.append(avatar, label, count);
    chip.addEventListener(
      "click",
      () => selectCompany(isActive ? null : comp.name)
    );
    return chip;
  }
  function renderFormatBar(scopedQuestions) {
    els.formatFilterBar.replaceChildren();
    const counts = { ALL: scopedQuestions.length };
    for (const fmt of PRACTICE_FORMATS) counts[fmt] = 0;
    for (const q of scopedQuestions) counts[q.f] = (counts[q.f] ?? 0) + 1;
    const entries = [
      { key: "ALL", label: "All Formats" },
      ...PRACTICE_FORMATS.map((fmt) => ({ key: fmt, label: fmt }))
    ];
    for (const entry of entries) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "format-pill";
      btn.setAttribute("aria-pressed", String(state.criteria.format === entry.key));
      btn.addEventListener("click", () => {
        state.criteria.format = entry.key;
        state.page = 1;
        writeUrlParams();
        renderAll();
      });
      const lbl = document.createElement("span");
      lbl.textContent = entry.label;
      const cnt = document.createElement("span");
      cnt.className = "chip-count";
      cnt.textContent = (counts[entry.key] ?? 0).toLocaleString();
      btn.append(lbl, cnt);
      els.formatFilterBar.append(btn);
    }
  }
  function renderActiveFilterChips() {
    els.activeFiltersStrip.replaceChildren();
    const chips = [];
    if (state.criteria.company) {
      chips.push({
        label: `Company: ${state.criteria.company}`,
        onClear: () => selectCompany(null)
      });
    }
    for (const role of state.criteria.roles) {
      chips.push({
        label: `Role: ${role}`,
        onClear: () => {
          state.criteria.roles = state.criteria.roles.filter((r) => r !== role);
          syncRoleCheckboxes();
          state.page = 1;
          writeUrlParams();
          renderAll();
        }
      });
    }
    if (state.criteria.stage !== "ALL") {
      chips.push({
        label: `Stage: ${state.criteria.stage}`,
        onClear: () => {
          state.criteria.stage = "ALL";
          els.stageFilter.value = "ALL";
          state.page = 1;
          writeUrlParams();
          renderAll();
        }
      });
    }
    if (state.criteria.difficulty !== "ALL") {
      chips.push({
        label: `Difficulty: ${state.criteria.difficulty}`,
        onClear: () => {
          state.criteria.difficulty = "ALL";
          els.difficultyFilter.value = "ALL";
          state.page = 1;
          writeUrlParams();
          renderAll();
        }
      });
    }
    if (state.criteria.topic !== "ALL") {
      chips.push({
        label: `Topic: ${state.criteria.topic}`,
        onClear: () => {
          state.criteria.topic = "ALL";
          els.topicFilter.value = "ALL";
          state.page = 1;
          writeUrlParams();
          renderAll();
        }
      });
    }
    if (state.criteria.employment !== "ALL") {
      chips.push({
        label: `Type: ${state.criteria.employment}`,
        onClear: () => {
          state.criteria.employment = "ALL";
          els.employmentFilter.value = "ALL";
          state.page = 1;
          writeUrlParams();
          renderAll();
        }
      });
    }
    if (state.criteria.minSightings > 1) {
      chips.push({
        label: `Sightings: ${state.criteria.minSightings}+`,
        onClear: () => {
          state.criteria.minSightings = 1;
          els.sightingsFilter.value = "1";
          state.page = 1;
          renderAll();
        }
      });
    }
    if (state.criteria.freshness !== "all") {
      chips.push({
        label: `Recency: ${state.criteria.freshness}`,
        onClear: () => {
          state.criteria.freshness = "all";
          els.freshnessFilter.value = "all";
          state.page = 1;
          renderAll();
        }
      });
    }
    if (state.criteria.progress !== "all") {
      chips.push({
        label: `Status: ${state.criteria.progress}`,
        onClear: () => {
          state.criteria.progress = "all";
          els.progressFilter.value = "all";
          state.page = 1;
          renderAll();
        }
      });
    }
    if (state.criteria.format !== "ALL") {
      chips.push({
        label: `Format: ${state.criteria.format}`,
        onClear: () => {
          state.criteria.format = "ALL";
          state.page = 1;
          writeUrlParams();
          renderAll();
        }
      });
    }
    if (state.criteria.query.trim()) {
      chips.push({
        label: `Query: "${state.criteria.query.trim()}"`,
        onClear: () => {
          state.criteria.query = "";
          els.questionSearch.value = "";
          state.page = 1;
          writeUrlParams();
          renderAll();
        }
      });
    }
    els.activeFiltersStrip.hidden = chips.length === 0;
    for (const chip of chips) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "active-filter-chip";
      btn.textContent = `${chip.label} \xD7`;
      btn.addEventListener("click", chip.onClear);
      els.activeFiltersStrip.append(btn);
    }
    let moreCount = 0;
    if (state.criteria.employment !== "ALL") moreCount++;
    if (state.criteria.minSightings > 1) moreCount++;
    if (state.criteria.freshness !== "all") moreCount++;
    if (state.criteria.progress !== "all") moreCount++;
    els.moreFiltersBadge.hidden = moreCount === 0;
    els.moreFiltersBadge.textContent = String(moreCount);
    return chips.length > 0;
  }
  function updateSortHeaderIndicators() {
    const headers = els.table.tHead?.rows[0]?.cells;
    if (!headers) return;
    for (const th of headers) {
      const col = th.dataset.col;
      if (col && col === state.criteria.sortBy) {
        th.setAttribute("aria-sort", state.criteria.sortDir);
      } else {
        th.removeAttribute("aria-sort");
      }
    }
    const sortValue = `${state.criteria.sortBy}:${state.criteria.sortDir}`;
    if ([...els.sortSelect.options].some((o) => o.value === sortValue)) {
      els.sortSelect.value = sortValue;
    }
  }
  function renderAll() {
    if (!state.payload) return;
    els.statSolvedCount.textContent = state.progress.solvedIds.size.toLocaleString();
    syncRoleLabel();
    renderCompanyRibbon();
    const companyScoped = state.criteria.company ? state.payload.questions.filter(
      (q) => q.c.some((c) => normalizeText(c) === normalizeText(state.criteria.company))
    ) : state.payload.questions;
    if (state.criteria.company) {
      const compObj = state.companyByLower.get(normalizeText(state.criteria.company));
      if (compObj) {
        renderCompanyDossier(
          els.companyDossier,
          compObj,
          companyScoped,
          state.progress,
          state.criteria.format,
          (fmt) => {
            state.criteria.format = fmt;
            state.page = 1;
            writeUrlParams();
            renderAll();
          },
          () => selectCompany(null)
        );
      } else {
        els.companyDossier.replaceChildren();
        els.companyDossier.hidden = true;
      }
    } else {
      els.companyDossier.replaceChildren();
      els.companyDossier.hidden = true;
    }
    renderFormatBar(companyScoped);
    const hasFilters = renderActiveFilterChips();
    els.resetFiltersBtn.hidden = !hasFilters;
    const filtered = filterQuestions(
      state.payload.questions,
      state.criteria,
      state.progress,
      state.payload.meta.refTs
    );
    state.filteredList = filtered;
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    const startIdx = (state.page - 1) * state.pageSize;
    const pageItems = filtered.slice(startIdx, startIdx + state.pageSize);
    const startDisplay = total === 0 ? 0 : startIdx + 1;
    const endDisplay = Math.min(total, startIdx + pageItems.length);
    els.resultsSummary.textContent = state.criteria.company ? `${state.criteria.company}: showing ${startDisplay}\u2013${endDisplay} of ${total.toLocaleString()} questions` : `Showing ${startDisplay}\u2013${endDisplay} of ${total.toLocaleString()} questions`;
    els.pageIndicator.textContent = `${state.page} / ${totalPages}`;
    els.prevPageBtn.disabled = state.page <= 1;
    els.nextPageBtn.disabled = state.page >= totalPages;
    updateSortHeaderIndicators();
    els.emptyState.hidden = total > 0;
    const showTable = total > 0 && state.layout === "table";
    const showCards = total > 0 && state.layout === "cards";
    els.tableContainer.hidden = !showTable;
    els.cardsGrid.hidden = !showCards;
    const callbacks = {
      resolveDomain: resolveCompanyDomain,
      onToggleSolved: (id, solved) => {
        if (solved) state.progress.solvedIds.add(id);
        else state.progress.solvedIds.delete(id);
        saveSolvedIds(state.progress.solvedIds);
        renderAll();
      },
      onToggleBookmark: (id) => {
        if (state.progress.bookmarkedIds.has(id)) {
          state.progress.bookmarkedIds.delete(id);
        } else {
          state.progress.bookmarkedIds.add(id);
        }
        saveBookmarkedIds(state.progress.bookmarkedIds);
        renderAll();
      },
      onSelectCompany: (name) => selectCompany(name),
      onSelectTopic: (topic) => {
        state.criteria.topic = state.criteria.topic === topic ? "ALL" : topic;
        els.topicFilter.value = state.criteria.topic;
        state.page = 1;
        writeUrlParams();
        renderAll();
      },
      onOpenQuestion: (q) => openQuestionDialog(q)
    };
    if (showTable) {
      const frag = document.createDocumentFragment();
      for (const q of pageItems) {
        frag.append(buildQuestionRow(q, state.progress, callbacks));
      }
      els.tbody.replaceChildren(frag);
    } else if (showCards) {
      const frag = document.createDocumentFragment();
      for (const q of pageItems) {
        frag.append(buildQuestionCard(q, state.progress, callbacks));
      }
      els.cardsGrid.replaceChildren(frag);
    }
    if (state.view === "companies") {
      renderDirectory();
    }
  }
  function renderDirectory() {
    if (!state.payload) return;
    const companies = filterCompanies(
      state.payload.companies,
      state.dirQuery,
      state.dirFormat,
      state.dirRole,
      state.dirSort
    );
    els.dirSummary.textContent = `Showing ${companies.length.toLocaleString()} of ${state.payload.meta.totalCompanies.toLocaleString()} companies`;
    const solvedByCompany = /* @__PURE__ */ new Map();
    if (state.progress.solvedIds.size > 0) {
      for (const q of state.payload.questions) {
        if (!state.progress.solvedIds.has(q.id)) continue;
        for (const comp of q.c) {
          const key = normalizeText(comp);
          solvedByCompany.set(key, (solvedByCompany.get(key) ?? 0) + 1);
        }
      }
    }
    const frag = document.createDocumentFragment();
    for (const comp of companies) {
      const solved = solvedByCompany.get(normalizeText(comp.name)) ?? 0;
      frag.append(buildCompanyCard(comp, solved, (name) => selectCompany(name)));
    }
    els.companyGrid.replaceChildren(frag);
  }
  function handleSortByButton(button) {
    const th = button.closest("th");
    if (!th) return;
    const col = th.dataset.col;
    if (!col) return;
    const currentSort = th.getAttribute("aria-sort");
    const nextDir = currentSort === "ascending" ? "descending" : "ascending";
    state.criteria.sortBy = col;
    state.criteria.sortDir = nextDir;
    state.page = 1;
    renderAll();
    button.focus();
    const totalText = els.resultsSummary.textContent ?? "";
    els.sortStatus.textContent = `Sorted by ${button.textContent?.trim() ?? col}, ${nextDir}. ${totalText}`;
  }
  function setStudioTab(tab) {
    const map = [
      { key: "brief", btn: els.tabBrief, panel: els.panelBrief },
      { key: "approach", btn: els.tabApproach, panel: els.panelApproach },
      { key: "solution", btn: els.tabSolution, panel: els.panelSolution },
      { key: "notes", btn: els.tabNotes, panel: els.panelNotes }
    ];
    for (const item of map) {
      const active = item.key === tab;
      item.btn.setAttribute("aria-selected", String(active));
      item.panel.hidden = !active;
    }
  }
  function formatSeconds(total) {
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  function stopTimer() {
    if (state.timerHandle !== null) {
      window.clearInterval(state.timerHandle);
      state.timerHandle = null;
    }
    els.qdTimerToggle.textContent = "Start";
  }
  function resetTimer() {
    stopTimer();
    state.timerSeconds = 0;
    els.qdTimerDisplay.textContent = "00:00";
  }
  function loadStudioQuestion(q) {
    state.activeDialogQuestion = q;
    setStudioTab("brief");
    els.qdBadges.replaceChildren(createFormatBadge(q.f));
    const diffEl = createDifficultyBadge(q.diff);
    if (diffEl) els.qdBadges.append(diffEl);
    for (const stage of q.stages) {
      const sp = document.createElement("span");
      sp.className = "stage-pill";
      sp.textContent = stage;
      els.qdBadges.append(sp);
    }
    if (q.b === "hot" || q.b === "new") {
      els.qdBadges.append(createFreshnessElement(q.b, q.d));
    }
    els.qdTitle.textContent = q.t;
    els.qdDate.textContent = `LAST SEEN: ${q.d}`;
    els.qdSightings.textContent = `SIGHTINGS: ${q.sightings}`;
    els.qdDuration.textContent = q.mins ? `TARGET: ~${q.mins} MIN` : `FORMAT: ${q.f.toUpperCase()}`;
    const guide = buildPracticeGuide(q);
    els.qdBrief.textContent = guide.brief;
    els.qdCompanies.replaceChildren();
    for (const comp of q.c) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "company-chip";
      const avatar = createCompanyAvatar(comp, resolveCompanyDomain(comp), "chip");
      const label = document.createElement("span");
      label.textContent = comp;
      chip.append(avatar, label);
      chip.addEventListener("click", () => {
        els.dialog.close();
        selectCompany(comp);
      });
      els.qdCompanies.append(chip);
    }
    els.qdTopicsBlock.hidden = q.topics.length === 0;
    els.qdTopics.replaceChildren();
    for (const topic of q.topics) {
      const tBtn = document.createElement("button");
      tBtn.type = "button";
      tBtn.className = "topic-chip topic-chip--lg";
      tBtn.textContent = topic;
      tBtn.addEventListener("click", () => {
        els.dialog.close();
        state.criteria.topic = topic;
        els.topicFilter.value = topic;
        state.page = 1;
        writeUrlParams();
        renderAll();
      });
      els.qdTopics.append(tBtn);
    }
    const roleItems = [...q.roles, ...q.emp];
    els.qdRolesBlock.hidden = roleItems.length === 0;
    els.qdRoles.replaceChildren();
    for (const r of q.roles) {
      const pill = document.createElement("span");
      pill.className = "meta-pill";
      pill.textContent = r;
      els.qdRoles.append(pill);
    }
    for (const e of q.emp) {
      const pill = document.createElement("span");
      pill.className = "meta-pill meta-pill--emp";
      pill.textContent = e;
      els.qdRoles.append(pill);
    }
    const related = state.payload ? findRelatedQuestions(q, state.payload.questions, 5) : [];
    els.qdRelatedBlock.hidden = related.length === 0;
    els.qdRelated.replaceChildren();
    for (const rel of related) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "related-item-btn";
      const left = document.createElement("span");
      left.className = "related-title";
      left.textContent = rel.t;
      const right = document.createElement("span");
      right.className = "mono-label";
      right.textContent = `${rel.c[0] ?? ""} \xB7 ${rel.diff || rel.f}`;
      btn.append(left, right);
      btn.addEventListener("click", () => loadStudioQuestion(rel));
      els.qdRelated.append(btn);
    }
    els.qdChecklist.replaceChildren();
    for (const step of guide.checklist) {
      const li = document.createElement("li");
      li.className = "checklist-item";
      const label = document.createElement("label");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      const span = document.createElement("span");
      span.textContent = step;
      label.append(cb, span);
      li.append(label);
      els.qdChecklist.append(li);
    }
    els.qdTipsBlock.hidden = guide.topicTips.length === 0;
    els.qdTips.replaceChildren();
    for (const item of guide.topicTips) {
      const box = document.createElement("div");
      box.className = "tip-card";
      const head = document.createElement("div");
      head.className = "mono-label";
      head.textContent = item.topic;
      const body = document.createElement("p");
      body.textContent = item.tip;
      box.append(head, body);
      els.qdTips.append(box);
    }
    syncDialogProgressButtons(q.id);
    els.qdNotes.value = state.progress.notesById[q.id] ?? "";
    els.qdNotesStatus.textContent = els.qdNotes.value ? "Saved locally" : "Saved locally on input";
    const savedDraft = state.progress.draftsById[q.id];
    const lang = savedDraft ? normalizeStoredLanguage(savedDraft.lang) : defaultLanguageForQuestion(q);
    const solGuide = generateProblemGuide(q);
    renderApproachAndSolution(q, solGuide, lang);
    els.qdLangSelect.value = lang;
    els.qdCodeEditor.value = savedDraft ? savedDraft.code : buildStarterCode(q, lang);
    els.qdDraftStatus.textContent = savedDraft ? "Local draft loaded" : "Starter template";
    syncRunButtonState(lang);
    els.qdConsoleOutput.classList.remove("is-error");
    els.qdConsoleEngine.textContent = lang === "markdown" ? "SCRATCHPAD // MARKDOWN" : "COMPILER OUTPUT // READY";
    els.qdConsoleOutput.textContent = lang === "markdown" ? "Drafting in Markdown. All edits auto-save locally in your browser." : 'Click "\u25B6 Run Code" to compile and execute with real JDK / local / online compilers.';
    const idx = state.filteredList.findIndex((item) => item.id === q.id);
    els.qdPrevQBtn.disabled = idx <= 0;
    els.qdNextQBtn.disabled = idx === -1 || idx >= state.filteredList.length - 1;
    els.qdCopyBtn.textContent = "Copy Question Brief";
  }
  function renderApproachAndSolution(q, guide, editorLang) {
    els.qdPatternName.textContent = `PATTERN // ${guide.patternName}`;
    els.qdApproachSteps.replaceChildren();
    for (const step of guide.approachSteps) {
      const li = document.createElement("li");
      li.className = "approach-step";
      const strong = document.createElement("div");
      strong.className = "approach-step-title";
      strong.textContent = step.title;
      const detail = document.createElement("p");
      detail.className = "approach-step-detail";
      detail.textContent = step.detail;
      li.append(strong, detail);
      els.qdApproachSteps.append(li);
    }
    els.qdHintsList.replaceChildren();
    els.qdHintsToggleAll.setAttribute("aria-expanded", "false");
    els.qdHintsToggleAll.textContent = "Expand all";
    guide.hints.forEach((hintText, index) => {
      const details = document.createElement("details");
      details.className = "hint-item";
      const summary = document.createElement("summary");
      summary.textContent = `Hint ${index + 1} \u2014 Reveal step ${index + 1}`;
      const body = document.createElement("p");
      body.className = "hint-body";
      body.textContent = hintText;
      details.append(summary, body);
      els.qdHintsList.append(details);
    });
    els.qdComplexityBody.replaceChildren();
    for (const row of guide.complexities) {
      const tr = document.createElement("tr");
      const tdApp = document.createElement("td");
      tdApp.textContent = row.approach;
      const tdTime = document.createElement("td");
      tdTime.className = "mono-cell";
      tdTime.textContent = row.time;
      const tdSpace = document.createElement("td");
      tdSpace.className = "mono-cell";
      tdSpace.textContent = row.space;
      const tdNotes = document.createElement("td");
      tdNotes.textContent = row.notes;
      tr.append(tdApp, tdTime, tdSpace, tdNotes);
      els.qdComplexityBody.append(tr);
    }
    els.qdSolLang.value = mapEditorLangToSolutionKey(editorLang);
    renderReferenceSolutions(q, guide);
  }
  function renderReferenceSolutions(q, guide) {
    els.qdSolutionsBlock.hidden = guide.solutions.length === 0;
    els.qdSolutionsList.replaceChildren();
    if (guide.solutions.length === 0) return;
    const selectedKey = els.qdSolLang.value;
    for (const sol of guide.solutions) {
      const card = document.createElement("article");
      card.className = "solution-card";
      const head = document.createElement("div");
      head.className = "solution-head";
      const title = document.createElement("h3");
      title.className = "solution-title";
      title.textContent = sol.title;
      const badges = document.createElement("div");
      badges.className = "solution-badges";
      const tBadge = document.createElement("span");
      tBadge.className = "meta-pill";
      tBadge.textContent = `Time: ${sol.time}`;
      const sBadge = document.createElement("span");
      sBadge.className = "meta-pill meta-pill--emp";
      sBadge.textContent = `Space: ${sol.space}`;
      badges.append(tBadge, sBadge);
      head.append(title, badges);
      const desc = document.createElement("p");
      desc.className = "solution-desc";
      desc.textContent = sol.explanation;
      const codeText = sol.code[selectedKey] || sol.code.sql || sol.code.java || sol.code.python || "";
      const pre = document.createElement("pre");
      pre.className = "solution-code";
      pre.textContent = codeText;
      const actions = document.createElement("div");
      actions.className = "solution-actions";
      const loadBtn = document.createElement("button");
      loadBtn.type = "button";
      loadBtn.className = "btn-outline";
      loadBtn.textContent = "Load into Editor \u2192";
      loadBtn.addEventListener("click", () => {
        let targetLang = els.qdLangSelect.value;
        if (selectedKey === "java") {
          if (targetLang !== "java8" && targetLang !== "java17" && targetLang !== "java21") {
            targetLang = "java17";
          }
        } else {
          targetLang = selectedKey;
        }
        els.qdLangSelect.value = targetLang;
        els.qdCodeEditor.value = codeText;
        saveDraft(state.progress.draftsById, q.id, targetLang, codeText);
        els.qdDraftStatus.textContent = "Loaded reference solution";
        syncRunButtonState(targetLang);
        els.qdCodeEditor.focus();
      });
      actions.append(loadBtn);
      card.append(head, desc, pre, actions);
      els.qdSolutionsList.append(card);
    }
  }
  function syncRunButtonState(lang) {
    const runnable = lang !== "markdown";
    els.qdRunCodeBtn.disabled = !runnable;
    els.qdStdinWrap.hidden = !runnable;
    els.qdRunCodeBtn.title = runnable ? `Compile and run ${lang}` : "Execution is disabled for Architecture / STAR Markdown notes";
  }
  function openQuestionDialog(q) {
    resetTimer();
    loadStudioQuestion(q);
    els.dialog.showModal();
  }
  function syncDialogProgressButtons(id) {
    const isSolved = state.progress.solvedIds.has(id);
    const isBookmarked = state.progress.bookmarkedIds.has(id);
    els.qdSolvedBtn.setAttribute("aria-pressed", String(isSolved));
    els.qdSolvedBtn.textContent = isSolved ? "\u2713 Solved" : "\u2713 Solve";
    els.qdBookmarkBtn.setAttribute("aria-pressed", String(isBookmarked));
    els.qdBookmarkBtn.textContent = isBookmarked ? "\u2605 Saved" : "\u2606 Save";
  }
  async function runActiveProgram() {
    const lang = els.qdLangSelect.value;
    if (lang === "markdown") return;
    els.qdRunCodeBtn.disabled = true;
    els.qdRunCodeBtn.textContent = "Running...";
    els.qdConsoleOutput.classList.remove("is-error");
    els.qdConsoleEngine.textContent = `COMPILING / EXECUTING (${lang.toUpperCase()})...`;
    els.qdConsoleOutput.textContent = "Running program...";
    try {
      const res = await executeProgram(
        lang,
        els.qdCodeEditor.value,
        els.qdStdinInput.value
      );
      els.qdConsoleEngine.textContent = `${res.compiler.toUpperCase()} \xB7 EXIT ${res.exitCode} \xB7 ${res.durationMs} MS`;
      const parts = [];
      if (res.stdout.trim().length > 0) parts.push(res.stdout.trimEnd());
      if (res.stderr.trim().length > 0) parts.push(`[stderr]
${res.stderr.trimEnd()}`);
      if (parts.length === 0) parts.push("(program finished with empty output)");
      els.qdConsoleOutput.classList.toggle("is-error", !res.ok);
      els.qdConsoleOutput.textContent = parts.join("\n\n");
    } finally {
      els.qdRunCodeBtn.textContent = "\u25B6 Run Code";
      syncRunButtonState(els.qdLangSelect.value);
    }
  }
  function wireEvents() {
    els.brandReset.addEventListener("click", (e) => {
      e.preventDefault();
      setView("questions");
      resetFilters();
    });
    els.navQuestions.addEventListener("click", () => setView("questions"));
    els.navCompanies.addEventListener("click", () => setView("companies"));
    els.openAllCompaniesBtn.addEventListener("click", () => setView("companies"));
    els.companyJumpInput.addEventListener("change", () => {
      const val = els.companyJumpInput.value.trim();
      if (!val) {
        selectCompany(null);
        return;
      }
      if (state.companyByLower.has(normalizeText(val))) {
        selectCompany(val);
      } else {
        state.criteria.query = val;
        els.questionSearch.value = val;
        state.criteria.company = null;
        state.page = 1;
        writeUrlParams();
        renderAll();
      }
    });
    let searchTimer;
    els.questionSearch.addEventListener("input", () => {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => {
        state.criteria.query = els.questionSearch.value;
        state.page = 1;
        writeUrlParams();
        renderAll();
      }, 120);
    });
    els.clearRolesBtn.addEventListener("click", () => {
      state.criteria.roles = [];
      syncRoleCheckboxes();
      state.page = 1;
      writeUrlParams();
      renderAll();
    });
    els.stageFilter.addEventListener("change", () => {
      state.criteria.stage = els.stageFilter.value;
      state.page = 1;
      writeUrlParams();
      renderAll();
    });
    els.difficultyFilter.addEventListener("change", () => {
      state.criteria.difficulty = els.difficultyFilter.value;
      state.page = 1;
      writeUrlParams();
      renderAll();
    });
    els.topicFilter.addEventListener("change", () => {
      state.criteria.topic = els.topicFilter.value;
      state.page = 1;
      writeUrlParams();
      renderAll();
    });
    els.employmentFilter.addEventListener("change", () => {
      state.criteria.employment = els.employmentFilter.value;
      state.page = 1;
      writeUrlParams();
      renderAll();
    });
    els.sightingsFilter.addEventListener("change", () => {
      state.criteria.minSightings = Number(els.sightingsFilter.value) || 1;
      state.page = 1;
      renderAll();
    });
    els.freshnessFilter.addEventListener("change", () => {
      state.criteria.freshness = els.freshnessFilter.value;
      state.page = 1;
      renderAll();
    });
    els.progressFilter.addEventListener("change", () => {
      state.criteria.progress = els.progressFilter.value;
      state.page = 1;
      renderAll();
    });
    els.clearMoreFiltersBtn.addEventListener("click", () => {
      state.criteria.employment = "ALL";
      state.criteria.minSightings = 1;
      state.criteria.freshness = "all";
      state.criteria.progress = "all";
      els.employmentFilter.value = "ALL";
      els.sightingsFilter.value = "1";
      els.freshnessFilter.value = "all";
      els.progressFilter.value = "all";
      state.page = 1;
      writeUrlParams();
      renderAll();
    });
    els.sortSelect.addEventListener("change", () => {
      const [col, dir] = els.sortSelect.value.split(":");
      state.criteria.sortBy = col;
      state.criteria.sortDir = dir;
      state.page = 1;
      renderAll();
    });
    els.layoutTableBtn.addEventListener("click", () => {
      state.layout = "table";
      els.layoutTableBtn.setAttribute("aria-pressed", "true");
      els.layoutCardsBtn.setAttribute("aria-pressed", "false");
      renderAll();
    });
    els.layoutCardsBtn.addEventListener("click", () => {
      state.layout = "cards";
      els.layoutTableBtn.setAttribute("aria-pressed", "false");
      els.layoutCardsBtn.setAttribute("aria-pressed", "true");
      renderAll();
    });
    els.resetFiltersBtn.addEventListener("click", resetFilters);
    els.emptyResetBtn.addEventListener("click", resetFilters);
    els.pageSizeSelect.addEventListener("change", () => {
      state.pageSize = Number(els.pageSizeSelect.value) || 50;
      state.page = 1;
      renderAll();
    });
    els.prevPageBtn.addEventListener("click", () => {
      if (state.page > 1) {
        state.page -= 1;
        renderAll();
        els.tableContainer.scrollIntoView({ block: "nearest" });
      }
    });
    els.nextPageBtn.addEventListener("click", () => {
      state.page += 1;
      renderAll();
      els.tableContainer.scrollIntoView({ block: "nearest" });
    });
    els.table.addEventListener("command", (event) => {
      const cmdEvent = event;
      if (cmdEvent.command === "--sort" && cmdEvent.source) {
        handleSortByButton(cmdEvent.source);
      }
    });
    if (!("commandForElement" in HTMLButtonElement.prototype)) {
      for (const button of els.table.tHead.querySelectorAll(
        'button[command="--sort"]'
      )) {
        button.addEventListener("click", () => handleSortByButton(button));
      }
    }
    els.dirSearch.addEventListener("input", () => {
      state.dirQuery = els.dirSearch.value;
      renderDirectory();
    });
    els.dirRole.addEventListener("change", () => {
      state.dirRole = els.dirRole.value;
      renderDirectory();
    });
    els.dirFormat.addEventListener("change", () => {
      state.dirFormat = els.dirFormat.value;
      renderDirectory();
    });
    els.dirSort.addEventListener("change", () => {
      state.dirSort = els.dirSort.value;
      renderDirectory();
    });
    els.dialog.addEventListener("close", () => {
      els.dialog.returnValue = "";
      stopTimer();
      state.activeDialogQuestion = null;
    });
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e, dialog) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      els.dialog.addEventListener("pointerdown", (e) => {
        pressedOutside = outside(e, els.dialog);
      });
      els.dialog.addEventListener("pointerup", (e) => {
        if (pressedOutside && outside(e, els.dialog)) {
          els.dialog.close();
        }
      });
    }
    els.tabBrief.addEventListener("click", () => setStudioTab("brief"));
    els.tabApproach.addEventListener("click", () => setStudioTab("approach"));
    els.tabSolution.addEventListener("click", () => setStudioTab("solution"));
    els.tabNotes.addEventListener("click", () => setStudioTab("notes"));
    els.qdHintsToggleAll.addEventListener("click", () => {
      const expand = els.qdHintsToggleAll.getAttribute("aria-expanded") !== "true";
      for (const d of els.qdHintsList.querySelectorAll("details")) {
        d.open = expand;
      }
      els.qdHintsToggleAll.setAttribute("aria-expanded", String(expand));
      els.qdHintsToggleAll.textContent = expand ? "Collapse all" : "Expand all";
    });
    els.qdHintsList.addEventListener(
      "toggle",
      () => {
        const items = [...els.qdHintsList.querySelectorAll("details")];
        const allOpen = items.length > 0 && items.every((d) => d.open);
        els.qdHintsToggleAll.setAttribute("aria-expanded", String(allOpen));
        els.qdHintsToggleAll.textContent = allOpen ? "Collapse all" : "Expand all";
      },
      { capture: true }
    );
    els.qdSolLang.addEventListener("change", () => {
      const q = state.activeDialogQuestion;
      if (!q) return;
      renderReferenceSolutions(q, generateProblemGuide(q));
    });
    els.qdTimerToggle.addEventListener("click", () => {
      if (state.timerHandle !== null) {
        stopTimer();
      } else {
        els.qdTimerToggle.textContent = "Pause";
        state.timerHandle = window.setInterval(() => {
          state.timerSeconds += 1;
          els.qdTimerDisplay.textContent = formatSeconds(state.timerSeconds);
        }, 1e3);
      }
    });
    els.qdTimerReset.addEventListener("click", resetTimer);
    els.qdSolvedBtn.addEventListener("click", () => {
      const q = state.activeDialogQuestion;
      if (!q) return;
      if (state.progress.solvedIds.has(q.id)) {
        state.progress.solvedIds.delete(q.id);
      } else {
        state.progress.solvedIds.add(q.id);
      }
      saveSolvedIds(state.progress.solvedIds);
      syncDialogProgressButtons(q.id);
      renderAll();
    });
    els.qdBookmarkBtn.addEventListener("click", () => {
      const q = state.activeDialogQuestion;
      if (!q) return;
      if (state.progress.bookmarkedIds.has(q.id)) {
        state.progress.bookmarkedIds.delete(q.id);
      } else {
        state.progress.bookmarkedIds.add(q.id);
      }
      saveBookmarkedIds(state.progress.bookmarkedIds);
      syncDialogProgressButtons(q.id);
      renderAll();
    });
    els.qdNotes.addEventListener("input", () => {
      const q = state.activeDialogQuestion;
      if (!q) return;
      const text = els.qdNotes.value;
      if (text.trim().length > 0) {
        state.progress.notesById[q.id] = text;
      } else {
        delete state.progress.notesById[q.id];
      }
      saveNotes(state.progress.notesById);
      els.qdNotesStatus.textContent = text.trim() ? "Saved locally" : "Note cleared";
      renderAll();
    });
    els.qdLangSelect.addEventListener("change", () => {
      const q = state.activeDialogQuestion;
      if (!q) return;
      const lang = els.qdLangSelect.value;
      syncRunButtonState(lang);
      const existing = state.progress.draftsById[q.id];
      if (!existing || existing.code.trim() === "" || existing.lang !== lang) {
        els.qdCodeEditor.value = buildStarterCode(q, lang);
        saveDraft(state.progress.draftsById, q.id, lang, els.qdCodeEditor.value);
        els.qdDraftStatus.textContent = "Switched template";
      }
    });
    els.qdCodeEditor.addEventListener("input", () => {
      const q = state.activeDialogQuestion;
      if (!q) return;
      const lang = els.qdLangSelect.value;
      saveDraft(state.progress.draftsById, q.id, lang, els.qdCodeEditor.value);
      els.qdDraftStatus.textContent = "Draft saved locally";
    });
    els.qdResetCodeBtn.addEventListener("click", () => {
      const q = state.activeDialogQuestion;
      if (!q) return;
      const lang = els.qdLangSelect.value;
      clearDraft(state.progress.draftsById, q.id);
      els.qdCodeEditor.value = buildStarterCode(q, lang);
      els.qdDraftStatus.textContent = "Starter reset";
    });
    els.qdCopyCodeBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(els.qdCodeEditor.value);
        els.qdCopyCodeBtn.textContent = "Copied \u2713";
        window.setTimeout(() => {
          els.qdCopyCodeBtn.textContent = "Copy Code";
        }, 1500);
      } catch {
        els.qdCopyCodeBtn.textContent = "Copy failed";
      }
    });
    els.qdRunCodeBtn.addEventListener("click", () => {
      void runActiveProgram();
    });
    els.qdClearConsoleBtn.addEventListener("click", () => {
      els.qdConsoleOutput.classList.remove("is-error");
      els.qdConsoleOutput.textContent = "Console cleared.";
    });
    els.qdPrevQBtn.addEventListener("click", () => {
      const q = state.activeDialogQuestion;
      if (!q) return;
      const idx = state.filteredList.findIndex((item) => item.id === q.id);
      if (idx > 0) loadStudioQuestion(state.filteredList[idx - 1]);
    });
    els.qdNextQBtn.addEventListener("click", () => {
      const q = state.activeDialogQuestion;
      if (!q) return;
      const idx = state.filteredList.findIndex((item) => item.id === q.id);
      if (idx !== -1 && idx + 1 < state.filteredList.length) {
        loadStudioQuestion(state.filteredList[idx + 1]);
      }
    });
    els.qdCopyBtn.addEventListener("click", async () => {
      const q = state.activeDialogQuestion;
      if (!q) return;
      const guide = buildPracticeGuide(q);
      const brief = [
        `# ${q.t}`,
        `Companies: ${q.c.join(", ")}`,
        `Format: ${q.f}${q.diff ? ` | Difficulty: ${q.diff}` : ""}`,
        q.stages.length ? `Stage: ${q.stages.join(", ")}` : "",
        q.topics.length ? `Topics: ${q.topics.join(", ")}` : "",
        "",
        guide.brief
      ].filter(Boolean).join("\n");
      try {
        await navigator.clipboard.writeText(brief);
        els.qdCopyBtn.textContent = "Brief Copied \u2713";
        window.setTimeout(() => {
          els.qdCopyBtn.textContent = "Copy Question Brief";
        }, 1600);
      } catch {
        els.qdCopyBtn.textContent = "Copy unavailable";
      }
    });
    document.getElementById("hero-browse-questions")?.addEventListener("click", () => {
      setView("questions");
      document.getElementById("main-workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    document.getElementById("hero-browse-companies")?.addEventListener("click", () => {
      setView("companies");
      document.getElementById("main-workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    document.getElementById("ci-kbar")?.addEventListener("click", () => {
      setView("questions");
      document.getElementById("main-workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
      window.setTimeout(() => els.questionSearch.focus(), 180);
    });
    const openSampleCodingStudio = (tab = "brief") => {
      const sample = state.filteredList.find((q) => q.f === "Coding") ?? state.payload?.questions.find((q) => q.f === "Coding") ?? state.payload?.questions[0];
      if (!sample) return;
      loadStudioQuestion(sample);
      if (tab === "approach") els.tabApproach.click();
      else if (tab === "solution") els.tabSolution.click();
    };
    document.getElementById("hero-step-companies")?.addEventListener("click", () => {
      setView("companies");
      document.getElementById("main-workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    document.getElementById("hero-step-approach")?.addEventListener("click", () => {
      openSampleCodingStudio("approach");
    });
    document.getElementById("hero-step-complexity")?.addEventListener("click", () => {
      openSampleCodingStudio("solution");
    });
    document.getElementById("hero-step-compile")?.addEventListener("click", () => {
      openSampleCodingStudio("solution");
      window.setTimeout(() => els.qdCodeEditor.focus(), 100);
    });
    document.getElementById("hero-demo-open")?.addEventListener("click", () => {
      openSampleCodingStudio("brief");
    });
    document.addEventListener("keydown", (e) => {
      const isKSearch = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k";
      if (!isKSearch && (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey)) return;
      const target = e.target;
      if (!isKSearch && target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) {
        return;
      }
      e.preventDefault();
      if (state.view === "questions") {
        els.questionSearch.scrollIntoView({ behavior: "smooth", block: "center" });
        els.questionSearch.focus();
      } else {
        els.dirSearch.scrollIntoView({ behavior: "smooth", block: "center" });
        els.dirSearch.focus();
      }
    });
  }
  async function bootstrap() {
    initThemeControls();
    readUrlParams();
    wireEvents();
    try {
      const embedded = window.COMPANY_INTERVIEW_DATA;
      let payload;
      if (embedded && Array.isArray(embedded.questions)) {
        payload = embedded;
      } else {
        const res = await fetch("./data/question-bank.json");
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        payload = await res.json();
      }
      state.payload = payload;
      for (const comp of payload.companies) {
        state.companyByLower.set(normalizeText(comp.name), comp);
      }
      if (els.statTotalQuestions) {
        els.statTotalQuestions.textContent = payload.meta.totalQuestions.toLocaleString();
      }
      if (els.statTotalCompanies) {
        els.statTotalCompanies.textContent = payload.meta.totalCompanies.toLocaleString();
      }
      if (els.btnCompanyCount) {
        els.btnCompanyCount.textContent = payload.meta.totalCompanies.toLocaleString();
      }
      const heroQCount = document.getElementById("hero-stat-questions");
      if (heroQCount) heroQCount.textContent = payload.meta.totalQuestions.toLocaleString();
      const heroCCount = document.getElementById("hero-stat-companies");
      if (heroCCount) heroCCount.textContent = payload.meta.totalCompanies.toLocaleString();
      const heroTotalInline = document.getElementById("hero-lede-total");
      if (heroTotalInline) heroTotalInline.textContent = payload.meta.totalQuestions.toLocaleString();
      const heroCompInline = document.getElementById("hero-lede-companies");
      if (heroCompInline) heroCompInline.textContent = payload.meta.totalCompanies.toLocaleString();
      const datalistFrag = document.createDocumentFragment();
      for (const comp of payload.companies) {
        const opt = document.createElement("option");
        opt.value = comp.name;
        datalistFrag.append(opt);
      }
      els.companyDatalist.replaceChildren(datalistFrag);
      populateMetadataControls();
      if (state.criteria.company) {
        const matched = state.companyByLower.get(normalizeText(state.criteria.company));
        if (matched) {
          state.criteria.company = matched.name;
          els.companyJumpInput.value = matched.name;
        }
      }
      els.loadingState.hidden = true;
      setView(state.view);
      renderAll();
    } catch (err) {
      els.loadingState.textContent = `Failed to load question-bank.json: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
  void bootstrap();
})();
