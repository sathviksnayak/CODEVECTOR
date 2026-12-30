import { authoredProblem } from "./codevector-problem-authoring";
import type { CodeVectorAuthoredProblem } from "./codevector-problem-authoring";

function problem(input: {
  externalId: string;
  slug: string;
  title: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  tags: string[];
  timeLimitMs: number;
  description: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  sampleExplanation: string;
  referenceSolution: string;
  tests: Array<{
    input: string;
    expectedOutput: string;
    visibility: "SAMPLE" | "HIDDEN";
  }>;
}): CodeVectorAuthoredProblem {
  const {
    description,
    sampleExplanation,
    constraints,
    ...rest
  } = input;
  const sampleCases = input.tests
    .filter((test) => test.visibility === "SAMPLE")
    .map(
      (test, index) =>
        `Sample ${index + 1} input\n${test.input}Sample ${index + 1} output\n${test.expectedOutput}`
    )
    .join("\n");
  return authoredProblem({
    ...rest,
    constraints,
    statement: `${description}

Input
${input.inputFormat}

Output
${input.outputFormat}

Constraints
${constraints}

${sampleCases}

Sample explanation
${sampleExplanation}`,
  });
}

export const expandedProblemsC: CodeVectorAuthoredProblem[] = [
  problem({
    externalId: "cv-two-pointers-015",
    slug: "longest-window-with-two-copies",
    title: "Longest Window With Two Copies",
    difficulty: "MEDIUM",
    tags: ["two-pointers", "sliding-window", "arrays"],
    timeLimitMs: 2000,
    description:
      "A window is valid when no integer occurs more than twice in it. Find the maximum length of a contiguous valid window.",
    inputFormat: "The first line contains n. The second line contains n integers.",
    outputFormat: "Print the largest valid window length.",
    constraints: "1 <= n <= 10000; -10^9 <= ai <= 10^9.",
    sampleExplanation:
      "In the first sample, the longest valid window is 4 1 4 2, of length 4. In the second, the three equal values are all allowed.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;unordered_map<int,int> f;vector<int>a(n);for(int&x:a)cin>>x;int l=0,b=0;for(int r=0;r<n;r++){f[a[r]]++;while(f[a[r]]>2)f[a[l++]]--;b=max(b,r-l+1);}cout<<b<<'\n';}`,
    tests: [
      { input: "6\n4 1 4 2 4 1\n", expectedOutput: "4\n", visibility: "SAMPLE" },
      { input: "3\n8 8 8\n", expectedOutput: "3\n", visibility: "SAMPLE" },
      { input: "1\n-7\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "5\n1 2 3 4 5\n", expectedOutput: "5\n", visibility: "HIDDEN" },
      { input: "6\n2 2 2 2 2 2\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "7\n1 2 1 3 1 4 1\n", expectedOutput: "5\n", visibility: "HIDDEN" },
      { input: `10000\n${Array(10000).fill("9").join(" ")}\n`, expectedOutput: "2\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-two-pointers-016",
    slug: "closest-values-from-two-shelves",
    title: "Closest Values From Two Shelves",
    difficulty: "MEDIUM",
    tags: ["two-pointers", "sorting", "arrays"],
    timeLimitMs: 2000,
    description:
      "Two shelves contain sorted integer labels. Choose one label from each shelf so that their absolute difference is as small as possible. Print that smallest difference.",
    inputFormat:
      "The first line contains n and m. The second line contains n non-decreasing integers. The third line contains m non-decreasing integers.",
    outputFormat: "Print the minimum absolute difference.",
    constraints:
      "1 <= n,m <= 3000; -10^9 <= every label <= 10^9; each list is non-decreasing.",
    sampleExplanation:
      "The values 12 and 13 are one apart in the first sample. The second sample has identical values at both ends.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,m;if(!(cin>>n>>m))return 0;vector<long long>a(n),b(m);for(auto&x:a)cin>>x;for(auto&x:b)cin>>x;int i=0,j=0;long long ans=LLONG_MAX;while(i<n&&j<m){ans=min(ans,llabs(a[i]-b[j]));if(a[i]<b[j])i++;else j++;}cout<<ans<<'\n';}`,
    tests: [
      { input: "4 3\n1 8 12 30\n5 13 40\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "2 2\n-5 7\n-5 7\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "1 1\n-1000000000\n1000000000\n", expectedOutput: "2000000000\n", visibility: "HIDDEN" },
      { input: "1 4\n3\n-9 -2 6 20\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "4 1\n-8 -3 2 9\n5\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "5 5\n0 10 20 30 40\n4 14 24 34 44\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: `3000 3000\n${Array.from({ length: 3000 }, (_, i) => i * 3).join(" ")}\n${Array.from({ length: 3000 }, (_, i) => i * 3 + 1).join(" ")}\n`, expectedOutput: "1\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-two-pointers-017",
    slug: "shortest-positive-window-reaching-goal",
    title: "Shortest Positive Window Reaching a Goal",
    difficulty: "EASY",
    tags: ["two-pointers", "sliding-window", "arrays"],
    timeLimitMs: 1500,
    description:
      "Given positive integers and a target T, find the shortest non-empty contiguous segment whose sum is at least T. Print 0 when no such segment exists.",
    inputFormat:
      "The first line contains n and T. The second line contains n positive integers.",
    outputFormat: "Print the minimum segment length, or 0 if no segment qualifies.",
    constraints:
      "1 <= n <= 5000; 1 <= T <= 10^18; 1 <= ai <= 10^9.",
    sampleExplanation:
      "In the first sample, the single value 8 reaches the target. In the second, the full array sums to only 6.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long t;if(!(cin>>n>>t))return 0;vector<long long>a(n);for(auto&x:a)cin>>x;int l=0,ans=n+1;long long s=0;for(int r=0;r<n;r++){s+=a[r];while(s>=t){ans=min(ans,r-l+1);s-=a[l++];}}cout<<(ans==n+1?0:ans)<<'\n';}`,
    tests: [
      { input: "6 8\n2 3 1 2 8 1\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "3 10\n1 2 3\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "1 1\n1\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "5 11\n1 2 3 4 5\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "4 10\n5 5 5 5\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "6 15\n1 1 1 1 1 1\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: `5000 1000000000000\n${Array(5000).fill("1000000000").join(" ")}\n`, expectedOutput: "1000\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-two-pointers-018",
    slug: "count-subarrays-with-few-distinct-values",
    title: "Count Subarrays With Few Distinct Values",
    difficulty: "MEDIUM",
    tags: ["two-pointers", "sliding-window", "hashing"],
    timeLimitMs: 2500,
    description:
      "Count contiguous subarrays containing at most K distinct integer values. Two subarrays are different when their endpoint positions differ.",
    inputFormat: "The first line contains n and K. The second line contains n integers.",
    outputFormat: "Print the number of qualifying subarrays.",
    constraints: "1 <= n <= 10000; 0 <= K <= n; -10^9 <= ai <= 10^9.",
    sampleExplanation:
      "For K=2, all subarrays except the full three-value range qualify, giving 5. K=0 permits only the empty collection of non-empty subarrays.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;long long atMost(vector<int>&a,int k){if(k<0)return 0;unordered_map<int,int>f;int l=0;long long z=0;for(int r=0;r<(int)a.size();r++){f[a[r]]++;while((int)f.size()>k){if(--f[a[l]]==0)f.erase(a[l]);l++;}z+=r-l+1;}return z;}int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,k;if(!(cin>>n>>k))return 0;vector<int>a(n);for(int&x:a)cin>>x;cout<<atMost(a,k)<<'\n';}`,
    tests: [
      { input: "3 2\n1 2 3\n", expectedOutput: "5\n", visibility: "SAMPLE" },
      { input: "4 0\n7 7 7 7\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "1 1\n-4\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "4 1\n5 5 5 5\n", expectedOutput: "10\n", visibility: "HIDDEN" },
      { input: "5 5\n1 2 3 4 5\n", expectedOutput: "15\n", visibility: "HIDDEN" },
      { input: "5 2\n1 2 1 2 3\n", expectedOutput: "13\n", visibility: "HIDDEN" },
      { input: `10000 1\n${Array(10000).fill("6").join(" ")}\n`, expectedOutput: "50005000\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-two-pointers-019",
    slug: "merge-ordered-event-streams",
    title: "Merge Ordered Event Streams",
    difficulty: "EASY",
    tags: ["two-pointers", "arrays", "sorting"],
    timeLimitMs: 2000,
    description:
      "Two event streams are already sorted by timestamp. Merge them into one non-decreasing stream. When timestamps are equal, output the value from the first stream before the value from the second. Preserve the order within each stream.",
    inputFormat:
      "The first line contains n and m. The second line contains n integers. The third line contains m integers.",
    outputFormat: "Print all n+m merged timestamps on one line separated by spaces.",
    constraints:     "0 <= n,m <= 4000; 1 <= n+m; each timestamp is in [-10^9,10^9].",
    sampleExplanation:
      "The equal 4 appears first from the first stream. The second sample has an empty first stream, so the second stream is unchanged.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,m;if(!(cin>>n>>m))return 0;vector<long long>a(n),b(m);for(auto&x:a)cin>>x;for(auto&x:b)cin>>x;int i=0,j=0;bool first=1;while(i<n||j<m){long long x;if(j==m||(i<n&&a[i]<=b[j]))x=a[i++];else x=b[j++];if(!first)cout<<' ';cout<<x;first=0;}cout<<'\n';}`,
    tests: [
      { input: "4 3\n1 4 4 9\n2 4 8\n", expectedOutput: "1 2 4 4 4 8 9\n", visibility: "SAMPLE" },
      { input: "0 3\n\n-2 0 7\n", expectedOutput: "-2 0 7\n", visibility: "SAMPLE" },
      { input: "1 0\n5\n\n", expectedOutput: "5\n", visibility: "HIDDEN" },
      { input: "3 3\n-9 -1 8\n-8 0 10\n", expectedOutput: "-9 -8 -1 0 8 10\n", visibility: "HIDDEN" },
      { input: "2 4\n1 100\n2 3 4 5\n", expectedOutput: "1 2 3 4 5 100\n", visibility: "HIDDEN" },
      { input: "4 2\n6 6 6 6\n6 6\n", expectedOutput: "6 6 6 6 6 6\n", visibility: "HIDDEN" },
      { input: `4000 4000\n${Array.from({ length: 4000 }, (_, i) => i * 2).join(" ")}\n${Array.from({ length: 4000 }, (_, i) => i * 2 + 1).join(" ")}\n`, expectedOutput: `${Array.from({ length: 8000 }, (_, i) => i).join(" ")}\n`, visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-two-pointers-020",
    slug: "shortest-segment-covering-required-labels",
    title: "Shortest Segment Covering Required Labels",
    difficulty: "HARD",
    tags: ["two-pointers", "sliding-window", "hashing"],
    timeLimitMs: 3000,
    description:
      "A sequence contains labels from 1 through C. You are given a multiset of required labels. Find the shortest contiguous segment containing every required label at least as many times as it occurs in the multiset. Print 0 if no segment qualifies.",
    inputFormat:
      "The first line contains n, C, and k. The second line contains n sequence labels. The third line contains k required labels.",
    outputFormat: "Print the minimum segment length, or 0 if it does not exist.",
    constraints:
      "1 <= n <= 10000; 1 <= C <= 10000; 1 <= k <= 10000; all labels are in [1,C].",
    sampleExplanation:
      "The first sample's segment 2 1 3 contains both required labels. In the second sample, two copies of label 4 are required and both occur in the full sequence.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,c,k;if(!(cin>>n>>c>>k))return 0;vector<int>a(n),need(c+1),have(c+1);for(int&x:a)cin>>x;for(int i=0,x;i<k;i++){cin>>x;need[x]++;}int missing=k,l=0,b=n+1;for(int r=0;r<n;r++){if(have[a[r]]<need[a[r]])missing--;have[a[r]]++;while(!missing){b=min(b,r-l+1);if(have[a[l]]<=need[a[l]])missing++;have[a[l++]]--;}}cout<<(b==n+1?0:b)<<'\n';}`,
    tests: [
      { input: "7 5 2\n5 2 1 3 2 1 4\n1 3\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "5 5 2\n4 1 4 2 4\n4 4\n", expectedOutput: "3\n", visibility: "SAMPLE" },
      { input: "1 1 1\n1\n1\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "4 3 2\n1 1 2 3\n2 2\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "6 4 3\n1 2 1 3 2 1\n1 1 2\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "8 4 3\n4 4 4 1 2 2 3 4\n2 2 3\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: `10000 2 5000\n${Array(5000).fill("1").join(" ")} ${Array(5000).fill("2").join(" ")}\n${Array(5000).fill("2").join(" ")}\n`, expectedOutput: "5000\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-prefix-011",
    slug: "range-xor-checkpoints",
    title: "Range XOR Checkpoints",
    difficulty: "EASY",
    tags: ["prefix-sums", "bit-manipulation", "arrays"],
    timeLimitMs: 1500,
    description:
      "A device records integer readings. Answer each query with the bitwise XOR of all readings from index l through r, inclusive. Endpoints are 1-based.",
    inputFormat:
      "The first line contains n and q. The second line contains n non-negative integers. Each of the next q lines contains l and r.",
    outputFormat: "Print one XOR result per query.",
    constraints: "1 <= n,q <= 10000; 0 <= ai <= 10^9; 1 <= l <= r <= n.",
    sampleExplanation:
      "The XOR of 5, 2, and 7 is 0. A one-element query returns that element unchanged.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,q;if(!(cin>>n>>q))return 0;vector<int>p(n+1);for(int i=1,x;i<=n;i++){cin>>x;p[i]=p[i-1]^x;}while(q--){int l,r;cin>>l>>r;cout<<(p[r]^p[l-1])<<'\n';}}`,
    tests: [
      { input: "5 3\n5 2 7 2 5\n1 3\n2 4\n5 5\n", expectedOutput: "0\n7\n5\n", visibility: "SAMPLE" },
      { input: "3 2\n0 0 0\n1 3\n2 2\n", expectedOutput: "0\n0\n", visibility: "SAMPLE" },
      { input: "1 1\n1000000000\n1 1\n", expectedOutput: "1000000000\n", visibility: "HIDDEN" },
      { input: "4 2\n9 9 9 9\n1 4\n2 3\n", expectedOutput: "0\n0\n", visibility: "HIDDEN" },
      { input: "6 2\n1 2 4 8 16 32\n1 6\n3 5\n", expectedOutput: "63\n28\n", visibility: "HIDDEN" },
      { input: "5 3\n7 1 7 1 7\n1 5\n2 4\n3 3\n", expectedOutput: "7\n0\n7\n", visibility: "HIDDEN" },
      { input: `10000 2\n${Array(10000).fill("1").join(" ")}\n1 10000\n5001 10000\n`, expectedOutput: "0\n0\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-prefix-012",
    slug: "count-balanced-prefixes",
    title: "Count Balanced Prefixes",
    difficulty: "EASY",
    tags: ["prefix-sums", "hashing", "strings"],
    timeLimitMs: 1500,
    description:
      "A string contains only A and B. A substring is balanced when it has the same number of A and B characters. Count all non-empty balanced substrings.",
    inputFormat: "One line containing the string.",
    outputFormat: "Print the number of balanced substrings.",
    constraints: "1 <= string length <= 60000.",
    sampleExplanation:
      "For ABAB, its three length-two substrings and the full string are balanced, giving 4. For AAA there is no balanced substring.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){string s;if(!(cin>>s))return 0;unordered_map<int,long long>f;f[0]=1;int d=0;long long ans=0;for(char c:s){d+=c=='A'?1:-1;ans+=f[d]++;}cout<<ans<<'\n';}`,
    tests: [
      { input: "ABAB\n", expectedOutput: "4\n", visibility: "SAMPLE" },
      { input: "AAA\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "A\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "AB\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "AABB\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "BBAA\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: `${"AB".repeat(30000)}\n`, expectedOutput: "900000000\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-prefix-013",
    slug: "subarrays-with-exact-total",
    title: "Subarrays With an Exact Total",
    difficulty: "MEDIUM",
    tags: ["prefix-sums", "hashing", "arrays"],
    timeLimitMs: 2000,
    description:
      "Count contiguous subarrays whose sum is exactly K. Values may be negative, zero, or positive.",
    inputFormat: "The first line contains n and K. The second line contains n integers.",
    outputFormat: "Print the number of matching subarrays.",
    constraints: "1 <= n <= 10000; -10^9 <= ai,K <= 10^9.",
    sampleExplanation:
      "The first sample has seven matching ranges. The second has six zero-sum ranges.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long k;if(!(cin>>n>>k))return 0;unordered_map<long long,long long>f;f[0]=1;long long s=0,ans=0;for(int i=0;i<n;i++){long long x;cin>>x;s+=x;ans+=f[s-k];f[s]++;}cout<<ans<<'\n';}`,
    tests: [
      { input: "5 3\n1 2 1 2 1\n", expectedOutput: "4\n", visibility: "SAMPLE" },
      { input: "4 0\n0 0 0 0\n", expectedOutput: "10\n", visibility: "SAMPLE" },
      { input: "1 5\n5\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "5 7\n2 -2 3 4 -1\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "5 -1\n-1 0 -1 1 0\n", expectedOutput: "6\n", visibility: "HIDDEN" },
      { input: "4 100\n1 2 3 4\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: `10000 0\n${Array(10000).fill("0").join(" ")}\n`, expectedOutput: "50005000\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-prefix-014",
    slug: "longest-range-with-divisible-sum",
    title: "Longest Range With Divisible Sum",
    difficulty: "MEDIUM",
    tags: ["prefix-sums", "hashing", "arrays"],
    timeLimitMs: 2000,
    description:
      "Given an integer array and positive integer M, find the maximum length of a contiguous subarray whose sum is divisible by M. Negative values are allowed.",
    inputFormat: "The first line contains n and M. The second line contains n integers.",
    outputFormat: "Print the maximum length, or 0 if no non-empty range qualifies.",
    constraints: "1 <= n <= 10000; 1 <= M <= 10^9; -10^9 <= ai <= 10^9.",
    sampleExplanation:
      "The full first sample sums to 6, divisible by 3. In the second, no non-empty sum is divisible by 5.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long m;if(!(cin>>n>>m))return 0;unordered_map<long long,int>first;first[0]=0;long long s=0;int ans=0;for(int i=1;i<=n;i++){long long x;cin>>x;s=((s+x)%m+m)%m;if(first.count(s))ans=max(ans,i-first[s]);else first[s]=i;}cout<<ans<<'\n';}`,
    tests: [
      { input: "5 3\n2 1 4 2 -3\n", expectedOutput: "5\n", visibility: "SAMPLE" },
      { input: "3 5\n1 1 1\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "1 1\n-999999999\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "4 7\n7 -7 2 5\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: "5 4\n1 1 1 1 1\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: "6 6\n-1 -2 -3 4 5 3\n", expectedOutput: "6\n", visibility: "HIDDEN" },
      { input: `10000 1000000000\n${Array(10000).fill("1").join(" ")}\n`, expectedOutput: "0\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-prefix-015",
    slug: "submatrix-total-queries",
    title: "Submatrix Total Queries",
    difficulty: "MEDIUM",
    tags: ["prefix-sums", "matrices"],
    timeLimitMs: 2500,
    description:
      "For a grid of integers, answer queries for the sum in the rectangle with top-left cell (r1,c1) and bottom-right cell (r2,c2), inclusive. Coordinates are 1-based.",
    inputFormat:
      "The first line contains rows, columns, and q. The next rows lines each contain columns integers. Each query is r1 c1 r2 c2.",
    outputFormat: "Print each rectangle sum on its own line.",
    constraints:
      "1 <= rows,columns <= 100; rows*columns <= 10000; 1 <= q <= 10000; |cell| <= 10^6; valid ordered corners.",
    sampleExplanation:
      "The first rectangle has total 5. The second query selects only the bottom-left value, -2.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,m,q;if(!(cin>>n>>m>>q))return 0;vector<vector<long long>>p(n+1,vector<long long>(m+1));for(int i=1;i<=n;i++)for(int j=1,x;j<=m;j++){cin>>x;p[i][j]=x+p[i-1][j]+p[i][j-1]-p[i-1][j-1];}while(q--){int a,b,c,d;cin>>a>>b>>c>>d;cout<<p[c][d]-p[a-1][d]-p[c][b-1]+p[a-1][b-1]<<'\n';}}`,
    tests: [
      { input: "2 3 2\n1 2 3\n-2 4 5\n1 1 2 2\n2 1 2 1\n", expectedOutput: "5\n-2\n", visibility: "SAMPLE" },
      { input: "1 1 1\n-9\n1 1 1 1\n", expectedOutput: "-9\n", visibility: "SAMPLE" },
      { input: "2 2 2\n0 0\n0 0\n1 1 2 2\n1 2 2 2\n", expectedOutput: "0\n0\n", visibility: "HIDDEN" },
      { input: "2 3 1\n1000000 1000000 1000000\n1000000 1000000 1000000\n1 1 2 3\n", expectedOutput: "6000000\n", visibility: "HIDDEN" },
      { input: "3 2 2\n-1 2\n3 -4\n5 6\n1 1 3 2\n2 1 3 2\n", expectedOutput: "11\n10\n", visibility: "HIDDEN" },
      { input: "2 2 2\n1 -1\n-1 1\n1 1 2 2\n1 1 1 2\n", expectedOutput: "0\n0\n", visibility: "HIDDEN" },
      { input: `100 100 2\n${Array(100).fill(Array(100).fill("1").join(" ")).join("\n")}\n1 1 100 100\n50 25 100 75\n`, expectedOutput: "10000\n2601\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-prefix-016",
    slug: "longest-equal-three-symbol-range",
    title: "Longest Equal Three-Symbol Range",
    difficulty: "HARD",
    tags: ["prefix-sums", "hashing", "arrays"],
    timeLimitMs: 3000,
    description:
      "An array contains only 1, 2, and 3. Find the longest contiguous range containing equal counts of all three values. Print its length.",
    inputFormat: "The first line contains n. The second line contains n values, each 1, 2, or 3.",
    outputFormat: "Print the maximum qualifying length, or 0 if none exists.",
    constraints: "1 <= n <= 10000.",
    sampleExplanation:
      "The entire first sample contains two copies of each value. The second sample has no non-empty balanced range.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;map<pair<int,int>,int>first;first[{0,0}]=0;int a=0,b=0,ans=0;for(int i=1,x;i<=n;i++){cin>>x;if(x==1)a++;else if(x==2)b++;else{a--;b--;}pair<int,int>k={a,b};if(first.count(k))ans=max(ans,i-first[k]);else first[k]=i;}cout<<ans<<'\n';}`,
    tests: [
      { input: "6\n1 2 3 1 2 3\n", expectedOutput: "6\n", visibility: "SAMPLE" },
      { input: "4\n1 1 2 2\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "1\n3\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "3\n1 2 3\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "7\n1 2 1 3 2 3 3\n", expectedOutput: "6\n", visibility: "HIDDEN" },
      { input: "9\n3 3 3 1 2 1 2 1 2\n", expectedOutput: "6\n", visibility: "HIDDEN" },
      { input: `10000\n${Array(10000).fill("1 2 3").join(" ")}\n`, expectedOutput: "9999\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-prefix-017",
    slug: "count-ranges-with-sum-in-interval",
    title: "Count Ranges With Sum in an Interval",
    difficulty: "HARD",
    tags: ["prefix-sums", "hashing", "fenwick-tree"],
    timeLimitMs: 3500,
    description:
      "Count contiguous subarrays whose sum lies in the inclusive interval [L,R]. Array values may be negative. The answer can be large.",
    inputFormat:
      "The first line contains n, L, and R. The second line contains n integers.",
    outputFormat: "Print the number of qualifying subarrays.",
    constraints:
      "1 <= n <= 10000; -10^12 <= L <= R <= 10^12; -10^9 <= ai <= 10^9.",
    sampleExplanation:
      "In the first sample, the qualifying sums are 2, 3, and 5. The second sample has three zero-sum ranges.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;struct BIT{int n;vector<int>b;BIT(int n):n(n),b(n+1){}void add(int x){for(;x<=n;x+=x&-x)b[x]++;}long long sum(int x){long long s=0;for(;x;x-=x&-x)s+=b[x];return s;}};int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long L,R;if(!(cin>>n>>L>>R))return 0;vector<long long>p(n+1);for(int i=1;i<=n;i++){long long x;cin>>x;p[i]=p[i-1]+x;}vector<long long>v=p;for(long long x:p){v.push_back(x-L);v.push_back(x-R);}sort(v.begin(),v.end());v.erase(unique(v.begin(),v.end()),v.end());BIT bit(v.size());long long ans=0;for(long long x:p){int lo=lower_bound(v.begin(),v.end(),x-R)-v.begin()+1;int hi=upper_bound(v.begin(),v.end(),x-L)-v.begin();ans+=bit.sum(hi)-bit.sum(lo-1);int at=lower_bound(v.begin(),v.end(),x)-v.begin()+1;bit.add(at);}cout<<ans<<'\n';}`,
    tests: [
      { input: "4 2 5\n1 2 -1 3\n", expectedOutput: "7\n", visibility: "SAMPLE" },
      { input: "3 0 0\n0 0 0\n", expectedOutput: "6\n", visibility: "SAMPLE" },
      { input: "1 -5 -5\n-5\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "4 10 20\n1 2 3 4\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "5 -2 2\n1 -1 1 -1 1\n", expectedOutput: "15\n", visibility: "HIDDEN" },
      { input: "3 1 3\n-2 5 -1\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: `10000 0 0\n${Array(10000).fill("0").join(" ")}\n`, expectedOutput: "50005000\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-prefix-018",
    slug: "most-frequent-window-sum",
    title: "Most Frequent Window Sum",
    difficulty: "MEDIUM",
    tags: ["prefix-sums", "hashing", "arrays"],
    timeLimitMs: 2500,
    description:
      "For a given window length k, compute the sum of each contiguous window and print the largest number of windows sharing any one sum.",
    inputFormat: "The first line contains n and k. The second line contains n integers.",
    outputFormat: "Print the maximum frequency of a window sum.",
    constraints: "1 <= k <= n <= 10000; -10^9 <= ai <= 10^9.",
    sampleExplanation:
      "The first sample's four length-two sums are 3, 3, 5, and 5, so the maximum frequency is 2. In the second sample, each window sum is 1.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,k;if(!(cin>>n>>k))return 0;vector<long long>a(n);for(auto&x:a)cin>>x;unordered_map<long long,int>f;long long s=0;int ans=0;for(int i=0;i<n;i++){s+=a[i];if(i>=k)s-=a[i-k];if(i>=k-1)ans=max(ans,++f[s]);}cout<<ans<<'\n';}`,
    tests: [
      { input: "5 2\n1 2 1 4 1\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "4 1\n1 1 1 1\n", expectedOutput: "4\n", visibility: "SAMPLE" },
      { input: "1 1\n-9\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "5 5\n1 2 3 4 5\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "6 2\n3 -3 3 -3 3 -3\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "5 3\n1 1 1 1 2\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: `10000 5000\n${Array(10000).fill("0").join(" ")}\n`, expectedOutput: "5001\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-greedy-011",
    slug: "minimum-charging-stops",
    title: "Minimum Charging Stops",
    difficulty: "MEDIUM",
    tags: ["greedy", "priority-queue"],
    timeLimitMs: 2500,
    description:
      "A vehicle starts with energy E and consumes one unit per kilometer. Along a straight route are stations at increasing distances, each providing a fixed amount of energy. Find the fewest stations needed to reach distance D. Print -1 if impossible. The vehicle can store unlimited energy.",
    inputFormat:
      "The first line contains n, D, and E. Each of the next n lines contains station distance and energy supplied.",
    outputFormat: "Print the minimum number of stops, or -1.",
    constraints:
      "0 <= n <= 10000; 1 <= D <= 10^12; 0 <= E <= 10^12; 0 < distance < D; supply >= 0; station distances strictly increase.",
    sampleExplanation:
      "With initial energy 5, the first route can reach the station at 4, whose 6 units finish the trip. The second route cannot reach its only station.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long d,e;if(!(cin>>n>>d>>e))return 0;vector<pair<long long,long long>>s(n);for(auto&x:s)cin>>x.first>>x.second;priority_queue<long long>q;long long prev=0;int ans=0;for(int i=0;i<=n;i++){long long pos=i==n?d:s[i].first;while(e<pos-prev&&!q.empty()){e+=q.top();q.pop();ans++;}if(e<pos-prev){cout<<-1<<'\n';return 0;}e-=pos-prev;prev=pos;if(i<n)q.push(s[i].second);}cout<<ans<<'\n';}`,
    tests: [
      { input: "2 10 5\n4 6\n7 3\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "1 10 2\n5 20\n", expectedOutput: "-1\n", visibility: "SAMPLE" },
      { input: "0 8 8\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "3 20 3\n2 4\n5 10\n12 2\n", expectedOutput: "-1\n", visibility: "HIDDEN" },
      { input: "2 15 5\n3 0\n8 0\n", expectedOutput: "-1\n", visibility: "HIDDEN" },
      { input: "3 20 10\n2 100\n5 1\n9 1\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "1 1000000000000 1\n1 999999999999\n", expectedOutput: "1\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-greedy-012",
    slug: "maximum-nonoverlapping-bookings",
    title: "Maximum Nonoverlapping Bookings",
    difficulty: "EASY",
    tags: ["greedy", "sorting"],
    timeLimitMs: 2000,
    description:
      "Each booking occupies a half-open time interval [start,end), where start < end. Select the largest number of bookings that do not overlap. A booking beginning exactly when another ends is compatible.",
    inputFormat: "The first line contains n. Each of the next n lines contains start and end.",
    outputFormat: "Print the maximum number of selected bookings.",
    constraints: "0 <= n <= 5000; -10^9 <= start < end <= 10^9.",
    sampleExplanation:
      "Selecting [1,3), [3,5), and [5,7) gives three compatible bookings. Two identical intervals cannot both be selected.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<pair<long long,long long>>a(n);for(auto&x:a)cin>>x.first>>x.second;sort(a.begin(),a.end(),[](auto x,auto y){return x.second<y.second;});int ans=0;long long end=LLONG_MIN;for(auto [l,r]:a)if(l>=end){ans++;end=r;}cout<<ans<<'\n';}`,
    tests: [
      { input: "5\n1 3\n2 4\n3 5\n5 7\n6 8\n", expectedOutput: "3\n", visibility: "SAMPLE" },
      { input: "2\n4 8\n4 8\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "0\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "3\n-5 -3\n-3 0\n0 2\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "4\n1 10\n2 3\n3 4\n4 5\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "3\n0 2\n2 3\n3 4\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: `5000\n${Array.from({ length: 5000 }, (_, i) => `${i * 2} ${i * 2 + 1}`).join("\n")}\n`, expectedOutput: "5000\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-greedy-013",
    slug: "minimum-platforms-for-visitors",
    title: "Minimum Platforms for Visitors",
    difficulty: "MEDIUM",
    tags: ["greedy", "sorting", "two-pointers"],
    timeLimitMs: 2500,
    description:
      "Visitors arrive and leave at integer times. A visitor uses a platform during [arrival,departure), so a platform can be reused at the same time another visitor leaves. Find the minimum number of platforms needed.",
    inputFormat: "The first line contains n. The second line contains n arrival times. The third line contains n departure times.",
    outputFormat: "Print the minimum platform count.",
    constraints: "1 <= n <= 5000; 0 <= arrival < departure <= 10^9.",
    sampleExplanation:
      "At most two intervals overlap in the first sample. All four visitors in the second sample use a platform at time 2.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<long long>a(n),d(n);for(auto&x:a)cin>>x;for(auto&x:d)cin>>x;sort(a.begin(),a.end());sort(d.begin(),d.end());int i=0,j=0,cur=0,ans=0;while(i<n){if(a[i]<d[j]){ans=max(ans,++cur);i++;}else{cur--;j++;}}cout<<ans<<'\n';}`,
    tests: [
      { input: "4\n1 2 5 6\n4 3 7 8\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "4\n0 0 0 0\n2 2 2 2\n", expectedOutput: "4\n", visibility: "SAMPLE" },
      { input: "1\n5\n6\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "3\n1 3 5\n3 5 7\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "5\n1 2 3 4 5\n10 9 8 7 6\n", expectedOutput: "5\n", visibility: "HIDDEN" },
      { input: "4\n2 4 6 8\n3 5 7 9\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: `5000\n${Array(5000).fill("0").join(" ")}\n${Array(5000).fill("1").join(" ")}\n`, expectedOutput: "5000\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-greedy-014",
    slug: "minimum-refills-along-a-route",
    title: "Minimum Refills Along a Route",
    difficulty: "EASY",
    tags: ["greedy", "arrays"],
    timeLimitMs: 2000,
    description:
      "A traveler moves along a route of length D. A full tank allows at most R distance units. Given sorted refill-station positions, determine the minimum refills needed when the traveler always refills at a reachable station furthest ahead. Print -1 if the destination is unreachable.",
    inputFormat:
      "The first line contains D, R, and n. The second line contains n strictly increasing station positions.",
    outputFormat: "Print the number of refills after starting, or -1.",
    constraints: "1 <= D <= 10^9; 1 <= R <= 10^9; 0 <= n <= 10000; 0 < xi < D.",
    sampleExplanation:
      "The traveler refills at 4 and 8 to reach 10. A station at 4 cannot be reached when range is only 3.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);long long d,r;int n;if(!(cin>>d>>r>>n))return 0;vector<long long>x(n+1);for(int i=0;i<n;i++)cin>>x[i];x[n]=d;long long pos=0;int ans=0;while(pos+r<d){auto it=upper_bound(x.begin(),x.end(),pos+r);if(it==x.begin()){cout<<-1<<'\n';return 0;}--it;if(*it<=pos){cout<<-1<<'\n';return 0;}pos=*it;ans++;}cout<<ans<<'\n';}`,
    tests: [
      { input: "10 4 3\n2 4 8\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "10 3 2\n4 7\n", expectedOutput: "-1\n", visibility: "SAMPLE" },
      { input: "7 7 0\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "9 4 2\n4 8\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "10 5 1\n5\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "20 6 4\n3 6 9 15\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: `10001 1 10000\n${Array.from({ length: 10000 }, (_, i) => i + 1).join(" ")}\n`, expectedOutput: "10000\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-greedy-015",
    slug: "maximum-balanced-cargo-loads",
    title: "Maximum Balanced Cargo Loads",
    difficulty: "MEDIUM",
    tags: ["greedy", "sorting", "arrays"],
    timeLimitMs: 2500,
    description:
      "Each cargo item has a positive weight. A truck can carry at most capacity W. Find the maximum number of disjoint pairs whose total weight is at most W. An item can be used in at most one pair.",
    inputFormat: "The first line contains n and W. The second line contains n weights.",
    outputFormat: "Print the maximum number of pairs.",
    constraints: "1 <= n <= 5000; 1 <= W <= 10^9; 1 <= weight <= 10^9.",
    sampleExplanation:
      "Pairing 1 with 4 and 2 with 5 gives two valid pairs. In the second sample, no two weights fit together.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long w;if(!(cin>>n>>w))return 0;vector<long long>a(n);for(auto&x:a)cin>>x;sort(a.begin(),a.end());int l=0,r=n-1,ans=0;while(l<r){if(a[l]+a[r]<=w){ans++;l++;r--;}else r--;}cout<<ans<<'\n';}`,
    tests: [
      { input: "5 7\n1 2 4 5 6\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "4 5\n3 3 4 4\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "2 2\n1 1\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "6 10\n1 2 3 8 9 10\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "5 6\n2 2 2 2 2\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "4 10\n1 2 9 10\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: `5000 1000000000\n${Array(5000).fill("500000000").join(" ")}\n`, expectedOutput: "2500\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-greedy-016",
    slug: "minimum-removals-to-distinct-intervals",
    title: "Minimum Removals to Distinct Intervals",
    difficulty: "MEDIUM",
    tags: ["greedy", "sorting"],
    timeLimitMs: 2500,
    description:
      "Each record occupies a half-open interval [start,end). Remove as few records as possible so that no two remaining intervals overlap. Touching endpoints are allowed.",
    inputFormat: "The first line contains n. Each of the next n lines contains start and end.",
    outputFormat: "Print the minimum number of removed records.",
    constraints: "1 <= n <= 5000; -10^9 <= start < end <= 10^9.",
    sampleExplanation:
      "Three of the five sample records can remain, so two are removed. Among three fully overlapping intervals, only one can remain.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<pair<long long,long long>>a(n);for(auto&x:a)cin>>x.first>>x.second;sort(a.begin(),a.end(),[](auto x,auto y){return x.second<y.second;});int kept=0;long long end=LLONG_MIN;for(auto [l,r]:a)if(l>=end){kept++;end=r;}cout<<n-kept<<'\n';}`,
    tests: [
      { input: "5\n1 4\n2 3\n3 5\n5 7\n6 8\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "3\n0 5\n1 4\n2 3\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "1\n-2 8\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "4\n1 2\n2 3\n3 4\n4 5\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "5\n0 10\n0 10\n0 10\n0 10\n0 10\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: "5\n1 6\n2 4\n4 7\n6 8\n7 9\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: `5000\n${Array.from({ length: 5000 }, (_, i) => `${i} ${i + 1}`).join("\n")}\n`, expectedOutput: "0\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-greedy-017",
    slug: "minimum-cost-to-raise-every-score",
    title: "Minimum Cost to Raise Every Score",
    difficulty: "HARD",
    tags: ["greedy", "sorting", "proof"],
    timeLimitMs: 3000,
    description:
      "You may increase any score by one point at a time. Increasing a score from x to x+1 costs x+1 credits. Find the minimum credits needed to make every score at least target T.",
    inputFormat: "The first line contains n and T. The second line contains n scores.",
    outputFormat: "Print the minimum total cost.",
    constraints: "1 <= n <= 10000; 0 <= ai <= T <= 10^6.",
    sampleExplanation:
      "Raising 1 to 3 costs 2+3=5; raising 2 to 3 costs 3, for a total of 8. The second sample already meets the target.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long t;if(!(cin>>n>>t))return 0;long long ans=0;for(int i=0;i<n;i++){long long x;cin>>x;ans+=(t-x)*(t+x+1)/2;}cout<<ans<<'\n';}`,
    tests: [
      { input: "3 3\n1 2 3\n", expectedOutput: "8\n", visibility: "SAMPLE" },
      { input: "2 5\n5 5\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "1 1\n0\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "2 4\n0 3\n", expectedOutput: "14\n", visibility: "HIDDEN" },
      { input: "3 10\n1 1 1\n", expectedOutput: "162\n", visibility: "HIDDEN" },
      { input: "4 100\n99 98 97 96\n", expectedOutput: "10\n", visibility: "HIDDEN" },
      { input: `10000 1000000\n${Array(10000).fill("0").join(" ")}\n`, expectedOutput: "5000005000000000\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-greedy-018",
    slug: "maximum-minimum-relay-distance",
    title: "Maximum Minimum Relay Distance",
    difficulty: "HARD",
    tags: ["greedy", "binary-search", "sorting"],
    timeLimitMs: 3000,
    description:
      "Choose exactly k relay sites from n distinct positions on a straight route. Maximize the minimum distance between any two chosen sites.",
    inputFormat: "The first line contains n and k. The second line contains n distinct integer positions.",
    outputFormat: "Print the largest possible minimum pairwise distance.",
    constraints: "2 <= k <= n <= 200000; -10^9 <= position <= 10^9.",
    sampleExplanation:
      "Selecting positions 0, 8, and 16 gives minimum gap 8. In the second sample, choosing 1, 4, and 8 gives minimum gap 3.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,k;if(!(cin>>n>>k))return 0;vector<long long>x(n);for(auto&v:x)cin>>v;sort(x.begin(),x.end());auto ok=[&](long long d){int used=1;long long last=x[0];for(int i=1;i<n;i++)if(x[i]-last>=d){used++;last=x[i];if(used>=k)return true;}return false;};long long lo=0,hi=(x.back()-x.front())/(k-1)+1;while(lo+1<hi){long long mid=(lo+hi)/2;if(ok(mid))lo=mid;else hi=mid;}cout<<lo<<'\n';}`,
    tests: [
      { input: "5 3\n0 4 8 12 16\n", expectedOutput: "8\n", visibility: "SAMPLE" },
      { input: "4 3\n1 2 4 8\n", expectedOutput: "3\n", visibility: "SAMPLE" },
      { input: "2 2\n-5 7\n", expectedOutput: "12\n", visibility: "HIDDEN" },
      { input: "5 5\n1 2 3 4 5\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "5 2\n0 10 20 30 40\n", expectedOutput: "40\n", visibility: "HIDDEN" },
      { input: "6 3\n0 1 2 100 101 102\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: `10000 5000\n${Array.from({ length: 10000 }, (_, i) => i).join(" ")}\n`, expectedOutput: "2\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-stack-011",
    slug: "balanced-rotation-markers",
    title: "Balanced Rotation Markers",
    difficulty: "EASY",
    tags: ["stack", "strings"],
    timeLimitMs: 1500,
    description:
      "A marker string contains only parentheses and square brackets. Determine whether the markers are properly nested and matched. Openers must close in reverse order.",
    inputFormat: "One line containing the marker string.",
    outputFormat: "Print YES if the string is balanced, otherwise NO.",
    constraints: "1 <= string length <= 60000.",
    sampleExplanation:
      "The first sample closes each opener in reverse order. The second closes a parenthesis with the wrong bracket type.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){string s;if(!(cin>>s))return 0;vector<char>st;for(char c:s){if(c=='('||c=='[')st.push_back(c);else{if(st.empty()||(c==')'&&st.back()!='(')||(c==']'&&st.back()!='[')){cout<<"NO\n";return 0;}st.pop_back();}}cout<<(st.empty()?"YES\n":"NO\n");}`,
    tests: [
      { input: "([])[]\n", expectedOutput: "YES\n", visibility: "SAMPLE" },
      { input: "([)]\n", expectedOutput: "NO\n", visibility: "SAMPLE" },
      { input: "()\n", expectedOutput: "YES\n", visibility: "HIDDEN" },
      { input: "(\n", expectedOutput: "NO\n", visibility: "HIDDEN" },
      { input: "]]\n", expectedOutput: "NO\n", visibility: "HIDDEN" },
      { input: "[()[]]\n", expectedOutput: "YES\n", visibility: "HIDDEN" },
      { input: `${"(".repeat(30000)}${")".repeat(30000)}\n`, expectedOutput: "YES\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-stack-012",
    slug: "remove-adjacent-equal-pairs",
    title: "Remove Adjacent Equal Pairs",
    difficulty: "MEDIUM",
    tags: ["stack", "strings"],
    timeLimitMs: 2000,
    description:
      "Repeatedly remove any adjacent pair of equal characters until no such pair remains. The final string is independent of removal order. Print the remaining string, or EMPTY if nothing remains.",
    inputFormat: "One non-empty line containing lowercase English letters.",
    outputFormat: "Print the reduced string or the word EMPTY.",
    constraints: "1 <= string length <= 60000.",
    sampleExplanation:
      "Removing the first two a characters in the sample causes the two b characters to become adjacent and cancel as well. The second string is entirely removed.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){string s;if(!(cin>>s))return 0;string st;for(char c:s){if(!st.empty()&&st.back()==c)st.pop_back();else st.push_back(c);}cout<<(st.empty()?"EMPTY":st)<<'\n';}`,
    tests: [
      { input: "aabbc\n", expectedOutput: "c\n", visibility: "SAMPLE" },
      { input: "abba\n", expectedOutput: "EMPTY\n", visibility: "SAMPLE" },
      { input: "x\n", expectedOutput: "x\n", visibility: "HIDDEN" },
      { input: "aaaa\n", expectedOutput: "EMPTY\n", visibility: "HIDDEN" },
      { input: "abccba\n", expectedOutput: "EMPTY\n", visibility: "HIDDEN" },
      { input: "azxxzy\n", expectedOutput: "ay\n", visibility: "HIDDEN" },
      { input: `${"a".repeat(60000)}\n`, expectedOutput: "EMPTY\n", visibility: "HIDDEN" },
    ],
  }),
  problem({
    externalId: "cv-stack-013",
    slug: "largest-rectangle-under-a-profile",
    title: "Largest Rectangle Under a Profile",
    difficulty: "MEDIUM",
    tags: ["stack", "arrays", "monotonic-stack"],
    timeLimitMs: 2500,
    description:
      "A profile is made of adjacent unit-width columns with positive integer heights. Find the largest rectangle that fits entirely under the profile. A rectangle may span multiple neighboring columns.",
    inputFormat: "The first line contains n. The second line contains n heights.",
    outputFormat: "Print the maximum rectangle area.",
    constraints: "1 <= n <= 5000; 1 <= height <= 10^9.",
    sampleExplanation:
      "The first sample's best rectangle has height 3 across width 2. Four equal columns in the second sample form area 20.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<long long>h(n+1);for(int i=0;i<n;i++)cin>>h[i];vector<int>st;long long ans=0;for(int i=0;i<=n;i++){while(!st.empty()&&h[st.back()]>h[i]){long long x=h[st.back()];st.pop_back();int left=st.empty()?0:st.back()+1;ans=max(ans,x*(i-left));}st.push_back(i);}cout<<ans<<'\n';}`,
    tests: [
      { input: "5\n2 3 3 1 2\n", expectedOutput: "6\n", visibility: "SAMPLE" },
      { input: "4\n5 5 5 5\n", expectedOutput: "20\n", visibility: "SAMPLE" },
      { input: "1\n7\n", expectedOutput: "7\n", visibility: "HIDDEN" },
      { input: "5\n1 2 3 4 5\n", expectedOutput: "9\n", visibility: "HIDDEN" },
      { input: "5\n5 4 3 2 1\n", expectedOutput: "9\n", visibility: "HIDDEN" },
      { input: "6\n2 1 5 6 2 3\n", expectedOutput: "10\n", visibility: "HIDDEN" },
      { input: `5000\n${Array(5000).fill("1000000000").join(" ")}\n`, expectedOutput: "5000000000000\n", visibility: "HIDDEN" },
    ],
  }),
];
