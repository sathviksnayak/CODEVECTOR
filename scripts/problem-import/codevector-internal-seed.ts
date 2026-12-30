import type { CodeVectorProblemDraft } from "@/types/problem-import";

export interface CodeVectorInternalSeedProblem {
  externalId: string;
  referenceSolution: string;
  draft: CodeVectorProblemDraft;
}

function test(
  input: string,
  expectedOutput: string,
  visibility: "SAMPLE" | "HIDDEN",
  ordinal: number
) {
  return {
    input,
    expectedOutput,
    visibility,
    ordinal,
    origin: visibility === "SAMPLE" ? "SOURCE_PUBLIC" as const : "SOURCE_PRIVATE" as const,
  };
}

function problem(
  externalId: string,
  slug: string,
  title: string,
  difficulty: "EASY" | "MEDIUM" | "HARD",
  tags: string[],
  timeLimitMs: number,
  statement: string,
  inputFormat: string,
  outputFormat: string,
  referenceSolution: string,
  cases: Array<[string, string, "SAMPLE" | "HIDDEN"]>
): CodeVectorInternalSeedProblem {
  return {
    externalId,
    referenceSolution,
    draft: {
      slug,
      title,
      statement: {
        format: "plain-text",
        content: statement,
        inputFormat,
        outputFormat,
      },
      difficulty,
      tags,
      resourceLimits: {
        timeLimitMs,
        memoryLimitBytes: 128_000_000,
      },
      judge: { mode: "STANDARD_IO" },
      tests: cases.map(([input, output, visibility], ordinal) =>
        test(input, output, visibility, ordinal)
      ),
      provenance: {
        kind: "imported",
        platform: "CodeVector",
        dataset: "CodeVector Internal Original Seed, November 2026",
        externalId,
        importedAt: "2026-11-05T00:00:00.000Z",
        metadata: {
          attribution: "Original problem authored for CodeVector; not sourced from CodeContests or another third-party problem set.",
          contentOrigin: "codevector-internal",
        },
      },
    },
  };
}

export const codeVectorInternalSeed: CodeVectorInternalSeedProblem[] = [
  problem(
    "cv-impl-001",
    "count-multiples-of-three",
    "Count Multiples of Three",
    "EASY",
    ["implementation", "arithmetic"],
    1000,
    `Given a list of integers, count how many are divisible by 3. Negative values and zero are divisible by 3 when their remainder is zero.

Input
The first line contains an integer n. The second line contains n integers a1 through an.

Output
Print one integer: the number of values divisible by 3.

Constraints
1 <= n <= 200000
-1000000000 <= ai <= 1000000000`,
    "The input contains n followed by n signed integers.",
    "Print the count followed by a newline.",
    String.raw`#include <iostream>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, count = 0;
    if (!(cin >> n)) return 0;
    for (int i = 0, x; i < n; ++i) {
        cin >> x;
        if (x % 3 == 0) ++count;
    }
    cout << count << '\n';
}`,
    [
      ["6\n3 4 0 -6 8 12\n", "4\n", "SAMPLE"],
      ["1\n-3\n", "1\n", "HIDDEN"],
      ["5\n1 2 4 5 7\n", "0\n", "HIDDEN"],
      ["8\n-9 -1 0 2 6 10 15 1000000000\n", "4\n", "HIDDEN"],
    ]
  ),
  problem(
    "cv-array-002",
    "count-strict-peaks",
    "Count Strict Peaks",
    "EASY",
    ["arrays", "implementation"],
    1000,
    `An element of an integer array is a strict peak if it is greater than every existing neighbor. For an interior element, both neighbors must be smaller. For an endpoint, its single neighbor must be smaller. An array of length one has no peaks.

Input
The first line contains n. The second line contains n integers.

Output
Print the number of strict peaks.

Constraints
1 <= n <= 200000
-1000000000 <= ai <= 1000000000`,
    "The input contains n followed by n signed integers.",
    "Print the peak count followed by a newline.",
    String.raw`#include <iostream>
#include <vector>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<int> a(n);
    for (int &x : a) cin >> x;
    int peaks = 0;
    for (int i = 0; i < n; ++i) {
        bool peak = (i == 0 || a[i] > a[i - 1]) &&
                    (i + 1 == n || a[i] > a[i + 1]);
        if (peak && n > 1) ++peaks;
    }
    cout << peaks << '\n';
}`,
    [
      ["5\n1 4 2 5 3\n", "2\n", "SAMPLE"],
      ["1\n99\n", "0\n", "HIDDEN"],
      ["4\n1 3 3 1\n", "0\n", "HIDDEN"],
      ["6\n9 2 8 1 7 0\n", "3\n", "HIDDEN"],
    ]
  ),
  problem(
    "cv-string-003",
    "lowercase-vowel-count",
    "Lowercase Vowel Count",
    "EASY",
    ["strings", "implementation"],
    1000,
    `For each given line, count the lowercase English vowels a, e, i, o, and u. Uppercase letters are not vowels for this task.

Input
The input is one non-empty line containing only English letters.

Output
Print the number of lowercase vowels in the line.

Constraints
1 <= line length <= 200000`,
    "One line of English letters.",
    "Print the lowercase vowel count followed by a newline.",
    String.raw`#include <iostream>
#include <string>
using namespace std;
int main() {
    string s;
    if (!getline(cin, s)) return 0;
    int count = 0;
    for (char c : s)
        if (c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u')
            ++count;
    cout << count << '\n';
}`,
    [
      ["CodeVector\n", "4\n", "SAMPLE"],
      ["AEIOU\n", "0\n", "HIDDEN"],
      ["rhythm\n", "0\n", "HIDDEN"],
      ["beautiful day\n", "6\n", "HIDDEN"],
    ]
  ),
  problem(
    "cv-sort-004",
    "minimum-adjacent-gap",
    "Minimum Adjacent Gap",
    "EASY",
    ["sorting", "arrays"],
    1500,
    `You are given n integers. Find the smallest absolute difference between any two distinct elements at different positions. The difference is computed after sorting the values, so it is enough to compare neighboring sorted elements.

Input
The first line contains n. The second line contains n integers.

Output
Print the minimum difference.

Constraints
2 <= n <= 200000
-1000000000 <= ai <= 1000000000`,
    "The input contains n followed by n signed integers.",
    "Print the minimum difference followed by a newline.",
    String.raw`#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;
    sort(a.begin(), a.end());
    long long answer = a[1] - a[0];
    for (int i = 2; i < n; ++i)
        answer = min(answer, a[i] - a[i - 1]);
    cout << answer << '\n';
}`,
    [
      ["5\n8 1 14 4 9\n", "1\n", "SAMPLE"],
      ["2\n-1000000000 1000000000\n", "2000000000\n", "HIDDEN"],
      ["6\n7 7 20 1 3 11\n", "0\n", "HIDDEN"],
      ["7\n-8 -3 0 12 13 40 100\n", "1\n", "HIDDEN"],
    ]
  ),
  problem(
    "cv-search-005",
    "first-occurrence-queries",
    "First Occurrence Queries",
    "MEDIUM",
    ["binary-search", "arrays"],
    1500,
    `You are given a non-decreasing array and several query values. For each query, print the 1-based position of its first occurrence, or -1 if it does not occur.

Input
The first line contains n and q. The second line contains n non-decreasing integers. The third line contains q query integers.

Output
Print q answers in query order, separated by spaces, followed by a newline.

Constraints
1 <= n, q <= 200000
-1000000000 <= array values and query values <= 1000000000`,
    "The input contains n, q, the sorted array, and then q query values.",
    "Print the first 1-based index or -1 for each query.",
    String.raw`#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, q;
    if (!(cin >> n >> q)) return 0;
    vector<int> a(n);
    for (int &x : a) cin >> x;
    while (q--) {
        int x;
        cin >> x;
        auto it = lower_bound(a.begin(), a.end(), x);
        if (it == a.end() || *it != x) cout << -1;
        else cout << (it - a.begin() + 1);
        cout << (q ? ' ' : '\n');
    }
}`,
    [
      ["7 4\n1 2 2 2 5 8 8\n2 8 3 1\n", "2 6 -1 1\n", "SAMPLE"],
      ["1 3\n-5\n-5 0 -6\n", "1 -1 -1\n", "HIDDEN"],
      ["5 3\n0 0 0 0 0\n0 1 -1\n", "1 -1 -1\n", "HIDDEN"],
      ["6 2\n-9 -4 1 6 6 20\n6 -9\n", "4 1\n", "HIDDEN"],
    ]
  ),
  problem(
    "cv-two-pointers-006",
    "pairs-under-a-limit",
    "Pairs Under a Limit",
    "MEDIUM",
    ["two-pointers", "sorting"],
    2000,
    `Count pairs of distinct positions i < j such that ai + aj <= K. Every pair of positions is counted once, even when the values are equal.

Input
The first line contains n and K. The second line contains n integers.

Output
Print the number of qualifying pairs.

Constraints
2 <= n <= 200000
-1000000000 <= ai, K <= 1000000000`,
    "The input contains n, K, and n signed integers.",
    "Print the number of pairs followed by a newline.",
    String.raw`#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long k;
    if (!(cin >> n >> k)) return 0;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;
    sort(a.begin(), a.end());
    long long answer = 0;
    int left = 0, right = n - 1;
    while (left < right) {
        if (a[left] + a[right] <= k) {
            answer += right - left;
            ++left;
        } else {
            --right;
        }
    }
    cout << answer << '\n';
}`,
    [
      ["5 6\n1 2 4 5 7\n", "4\n", "SAMPLE"],
      ["4 -3\n-5 -2 0 8\n", "2\n", "HIDDEN"],
      ["4 4\n2 2 2 2\n", "6\n", "HIDDEN"],
      ["3 3\n-1000000000 0 1000000000\n", "2\n", "HIDDEN"],
    ]
  ),
  problem(
    "cv-prefix-007",
    "range-sum-queries",
    "Range Sum Queries",
    "MEDIUM",
    ["prefix-sums", "arrays"],
    2000,
    `Given an integer array, answer queries for the sum of a contiguous range. Each query uses 1-based inclusive endpoints l and r.

Input
The first line contains n and q. The second line contains n integers. Each of the next q lines contains l and r.

Output
Print the sum for each query on its own line.

Constraints
1 <= n, q <= 200000
1 <= l <= r <= n
-1000000000 <= ai <= 1000000000`,
    "The input contains n, q, the array, and q pairs of range endpoints.",
    "Print each inclusive range sum on its own line.",
    String.raw`#include <iostream>
#include <vector>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, q;
    if (!(cin >> n >> q)) return 0;
    vector<long long> prefix(n + 1, 0);
    for (int i = 1; i <= n; ++i) {
        long long x;
        cin >> x;
        prefix[i] = prefix[i - 1] + x;
    }
    while (q--) {
        int l, r;
        cin >> l >> r;
        cout << prefix[r] - prefix[l - 1] << '\n';
    }
}`,
    [
      ["5 3\n2 -1 4 6 3\n1 5\n2 4\n3 3\n", "14\n9\n4\n", "SAMPLE"],
      ["1 2\n-7\n1 1\n1 1\n", "-7\n-7\n", "HIDDEN"],
      ["4 2\n1000000000 1000000000 -1000000000 -1000000000\n1 2\n2 4\n", "2000000000\n-1000000000\n", "HIDDEN"],
      ["6 2\n5 0 0 -2 0 9\n2 5\n4 6\n", "-2\n7\n", "HIDDEN"],
    ]
  ),
  problem(
    "cv-greedy-008",
    "minimum-wifi-routers",
    "Minimum Wi-Fi Routers",
    "MEDIUM",
    ["greedy", "sorting"],
    2000,
    `A straight corridor has integer positions from 0 through L. A router placed at position x covers every point in [x-R, x+R]. You are given the positions of n rooms that need coverage. Find the minimum number of routers needed to cover all room positions. A router may be placed at any integer position, including outside the corridor.

Input
The first line contains n, L, and R. The second line contains n room positions in non-decreasing order.

Output
Print the minimum number of routers.

Constraints
1 <= n <= 200000
0 <= L <= 1000000000
1 <= R <= 1000000000
0 <= xi <= L`,
    "The input contains n, L, R and then n sorted room positions.",
    "Print the minimum number of routers followed by a newline.",
    String.raw`#include <iostream>
#include <vector>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long length, radius;
    if (!(cin >> n >> length >> radius)) return 0;
    vector<long long> x(n);
    for (auto &v : x) cin >> v;
    int answer = 0, i = 0;
    while (i < n) {
        long long leftmost = x[i];
        long long router = leftmost + radius;
        long long coveredThrough = router + radius;
        ++answer;
        while (i < n && x[i] <= coveredThrough) ++i;
    }
    cout << answer << '\n';
}`,
    [
      ["5 20 2\n1 2 4 10 11\n", "2\n", "SAMPLE"],
      ["1 10 1\n0\n", "1\n", "HIDDEN"],
      ["4 20 1\n0 5 10 15\n", "4\n", "HIDDEN"],
      ["6 30 3\n2 3 8 9 14 20\n", "3\n", "HIDDEN"],
    ]
  ),
  problem(
    "cv-graph-009",
    "components-and-largest",
    "Components and the Largest Group",
    "MEDIUM",
    ["graphs", "dfs", "bfs"],
    2500,
    `An undirected graph has n vertices numbered 1 through n and m edges. Find the number of connected components and the size of the largest component. Isolated vertices count as components of size one.

Input
The first line contains n and m. Each of the next m lines contains two endpoints u and v of an edge. There are no self-loops or duplicate edges.

Output
Print two integers: the number of connected components and the size of the largest component.

Constraints
1 <= n <= 200000
0 <= m <= 200000
1 <= u, v <= n`,
    "The input contains n, m and m undirected edges.",
    "Print the component count and largest component size.",
    String.raw`#include <iostream>
#include <vector>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<vector<int>> graph(n);
    while (m--) {
        int u, v;
        cin >> u >> v;
        --u; --v;
        graph[u].push_back(v);
        graph[v].push_back(u);
    }
    vector<char> seen(n, false);
    int components = 0, largest = 0;
    for (int start = 0; start < n; ++start) {
        if (seen[start]) continue;
        ++components;
        int size = 0;
        vector<int> stack{start};
        seen[start] = true;
        while (!stack.empty()) {
            int u = stack.back();
            stack.pop_back();
            ++size;
            for (int v : graph[u]) {
                if (!seen[v]) {
                    seen[v] = true;
                    stack.push_back(v);
                }
            }
        }
        if (size > largest) largest = size;
    }
    cout << components << ' ' << largest << '\n';
}`,
    [
      ["6 3\n1 2\n2 3\n5 6\n", "3 3\n", "SAMPLE"],
      ["1 0\n", "1 1\n", "HIDDEN"],
      ["5 0\n", "5 1\n", "HIDDEN"],
      ["7 6\n1 2\n2 3\n3 1\n4 5\n5 6\n6 7\n", "2 4\n", "HIDDEN"],
    ]
  ),
  problem(
    "cv-dp-010",
    "minimum-cost-to-position",
    "Minimum Cost to Reach the End",
    "HARD",
    ["dynamic-programming", "arrays"],
    2000,
    `There are n positions numbered 1 through n. You start at position 0 with total cost 0. From position i, you may move to i+1 or i+2, provided the destination is at most n. Landing on position j costs cj. Find the minimum total cost to reach position n.

Input
The first line contains n. The second line contains n non-negative costs c1 through cn.

Output
Print the minimum cost to reach position n.

Constraints
1 <= n <= 200000
0 <= cj <= 1000000000`,
    "The input contains n followed by n non-negative integer landing costs.",
    "Print the minimum possible total cost followed by a newline.",
    String.raw`#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> cost(n + 1), dp(n + 1, 0);
    for (int i = 1; i <= n; ++i) cin >> cost[i];
    for (int i = 1; i <= n; ++i) {
        if (i == 1) dp[i] = cost[i];
        else dp[i] = min(dp[i - 1], dp[i - 2]) + cost[i];
    }
    cout << dp[n] << '\n';
}`,
    [
      ["5\n3 8 2 4 1\n", "6\n", "SAMPLE"],
      ["1\n0\n", "0\n", "HIDDEN"],
      ["2\n9 4\n", "4\n", "HIDDEN"],
      ["6\n5 1 8 2 7 1\n", "4\n", "HIDDEN"],
    ]
  ),
];
