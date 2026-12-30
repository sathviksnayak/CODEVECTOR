import { authoredProblem } from "./codevector-problem-authoring";
import type { CodeVectorAuthoredProblem } from "./codevector-problem-authoring";

const repeated = (count: number, value: string) =>
  Array.from({ length: count }, () => value).join(" ");
const sequence = (count: number, start = 1) =>
  Array.from({ length: count }, (_, i) => String(start + i)).join(" ");
const repeatedLines = (count: number, value: string) =>
  Array.from({ length: count }, () => value).join("\n");
const rightChain = (count: number, start = 1) => {
  const tokens: string[] = [];
  for (let i = 0; i < count; i++) tokens.push(String(start + i), "#");
  tokens.push("#");
  return tokens.join(" ");
};
const heapPreorder = (count: number) => {
  const tokens: string[] = [];
  const visit = (i: number) => {
    if (i > count) {
      tokens.push("#");
      return;
    }
    tokens.push(String(i));
    visit(i * 2);
    visit(i * 2 + 1);
  };
  visit(1);
  return tokens.join(" ");
};
const balancedBstPreorder = (lo: number, hi: number) => {
  const tokens: string[] = [];
  const visit = (l: number, r: number) => {
    if (l > r) {
      tokens.push("#");
      return;
    }
    const mid = Math.floor((l + r) / 2);
    tokens.push(String(mid));
    visit(l, mid - 1);
    visit(mid + 1, r);
  };
  visit(lo, hi);
  return tokens.join(" ");
};
const pathEdges = (count: number) =>
  Array.from({ length: Math.max(0, count - 1) }, (_, i) => `${i + 1} ${i + 2}`).join("\n");
const pathDegreeOutput = (count: number) =>
  `${count}\n${Array.from({ length: count }, (_, i) => i === 0 || i === count - 1 ? 1 : 2).join(" ")}\n`;
const vertexLine = (count: number) =>
  Array.from({ length: count }, (_, i) => String(i + 1)).join(" ");
const openGrid = (n: number, m: number) =>
  `${n} ${m}\n${repeatedLines(n, ".".repeat(m))}\n`;

export const expandedProblemsD: CodeVectorAuthoredProblem[] = [
  authoredProblem({
    externalId: "cv-stack-014",
    slug: "well-formed-delimiter-sequence",
    title: "Well-Formed Delimiter Sequence",
    difficulty: "EASY",
    tags: ["stack", "strings"],
    timeLimitMs: 1000,
    statement: `Given a string containing only (, ), [, ], {, and }, decide whether its delimiters are properly nested. Every closing delimiter must match the most recent unmatched opening delimiter, and no opening delimiter may remain.

Sample
Input
()[]{}
Output
YES
Explanation: Each pair closes in reverse order of opening, so the sequence is well formed.`,
    inputFormat: "One line containing a string of delimiter characters.",
    outputFormat: "Print YES if the string is well formed, otherwise NO.",
    constraints: "1 <= string length <= 200000",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);string s;if(!(cin>>s))return 0;vector<char> st;bool ok=true;for(char c:s){if(c=='('||c=='['||c=='{')st.push_back(c);else{if(st.empty()){ok=false;break;}char o=st.back();st.pop_back();if((c==')'&&o!='(')||(c==']'&&o!='[')||(c=='}'&&o!='{')){ok=false;break;}}}cout<<(ok&&st.empty()?"YES":"NO")<<'\n';}`,
    tests: [
      { input: "()[]{}\n", expectedOutput: "YES\n", visibility: "SAMPLE" },
      { input: "([)]\n", expectedOutput: "NO\n", visibility: "SAMPLE" },
      { input: ")\n", expectedOutput: "NO\n", visibility: "HIDDEN" },
      { input: "{[()]}\n", expectedOutput: "YES\n", visibility: "HIDDEN" },
      { input: "(([[{{\n", expectedOutput: "NO\n", visibility: "HIDDEN" },
      { input: "([]{})]\n", expectedOutput: "NO\n", visibility: "HIDDEN" },
      { input: `${"(".repeat(30000)}${")".repeat(30000)}\n`, expectedOutput: "YES\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-stack-015",
    slug: "two-stack-queue-simulator",
    title: "Two-Stack Queue Simulator",
    difficulty: "MEDIUM",
    tags: ["queue", "stack", "simulation"],
    timeLimitMs: 2000,
    statement: `Simulate a FIFO queue using the commands ENQ x and DEQ. ENQ appends integer x. DEQ removes and prints the front value, or prints -1 if the queue is empty. The queue is initially empty.

Sample
Input
5
ENQ 4
ENQ 9
DEQ
DEQ
DEQ
Output
4
9
-1
Explanation: The two enqueued values leave in their arrival order; the last dequeue finds an empty queue.`,
    inputFormat: "The first line is q. Each of the next q lines is ENQ x or DEQ.",
    outputFormat: "For each DEQ, print the removed value or -1 on its own line.",
    constraints: "1 <= q <= 200000; -1000000000 <= x <= 1000000000",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int q;if(!(cin>>q))return 0;stack<int>a,b;while(q--){string op;cin>>op;if(op=="ENQ"){int x;cin>>x;a.push(x);}else{if(b.empty())while(!a.empty()){b.push(a.top());a.pop();}if(b.empty())cout<<-1<<'\n';else{cout<<b.top()<<'\n';b.pop();}}}}`,
    tests: [
      { input: "5\nENQ 4\nENQ 9\nDEQ\nDEQ\nDEQ\n", expectedOutput: "4\n9\n-1\n", visibility: "SAMPLE" },
      { input: "4\nDEQ\nENQ -3\nDEQ\nDEQ\n", expectedOutput: "-1\n-3\n-1\n", visibility: "SAMPLE" },
      { input: "1\nDEQ\n", expectedOutput: "-1\n", visibility: "HIDDEN" },
      { input: "6\nENQ 1\nENQ 2\nDEQ\nENQ 3\nDEQ\nDEQ\n", expectedOutput: "1\n2\n3\n", visibility: "HIDDEN" },
      { input: "4\nENQ 1000000000\nENQ -1000000000\nDEQ\nDEQ\n", expectedOutput: "1000000000\n-1000000000\n", visibility: "HIDDEN" },
      { input: `12000\n${repeatedLines(6000, "ENQ 7\nDEQ")}\n`, expectedOutput: `${repeatedLines(6000, "7")}\n`, visibility: "HIDDEN" },
      { input: "3\nENQ 0\nDEQ\nDEQ\n", expectedOutput: "0\n-1\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-stack-016",
    slug: "sum-of-subarray-minimums",
    title: "Sum of Subarray Minimums",
    difficulty: "HARD",
    tags: ["stack", "monotonic-stack", "arrays"],
    timeLimitMs: 3000,
    statement: `For every non-empty contiguous subarray of the given array, take its minimum. Print the sum of all these minima modulo 1000000007. Equal values are allowed; each subarray contributes once.

Sample
Input
4
3 1 2 4
Output
17
Explanation: The subarray minima are 3, 1, 2, 4, 1, 1, 2, 1, 1, and 1, whose sum is 17.`,
    inputFormat: "The first line contains n; the second line contains n integers.",
    outputFormat: "Print the sum modulo 1000000007.",
    constraints: "1 <= n <= 200000; 0 <= ai <= 1000000000",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;const long long M=1000000007;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<long long>a(n);for(auto&x:a)cin>>x;vector<int> st;long long ans=0;for(int i=0;i<=n;i++){long long cur=i==n?-1:a[i];while(!st.empty()&&a[st.back()]>cur){int j=st.back();st.pop_back();int left=st.empty()?-1:st.back();ans=(ans+a[j]*(j-left)%M*(i-j))%M;}st.push_back(i);}cout<<ans<<'\n';}`,
    tests: [
      { input: "4\n3 1 2 4\n", expectedOutput: "17\n", visibility: "SAMPLE" },
      { input: "3\n2 2 2\n", expectedOutput: "12\n", visibility: "SAMPLE" },
      { input: "1\n0\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "5\n5 4 3 2 1\n", expectedOutput: "35\n", visibility: "HIDDEN" },
      { input: "5\n1 2 3 4 5\n", expectedOutput: "35\n", visibility: "HIDDEN" },
      { input: `30000\n${repeated(30000, "1")}\n`, expectedOutput: "450015000\n", visibility: "HIDDEN" },
      { input: "6\n0 1000000000 0 1000000000 0 1000000000\n", expectedOutput: "999999986\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-linked-011",
    slug: "lower-middle-of-a-list",
    title: "Lower Middle of a List",
    difficulty: "EASY",
    tags: ["linked-lists", "two-pointers"],
    timeLimitMs: 1000,
    statement: `A list is encoded by its length n followed by its values from head to tail. Print the lower middle value: at zero-based index floor((n-1)/2). This chooses the first of the two middle nodes when n is even.

Sample
Input
4
8 3 6 2
Output
3
Explanation: The two middle positions are 1 and 2; the lower one contains 3.`,
    inputFormat: "The first line contains n. The second line contains n signed integers.",
    outputFormat: "Print the lower-middle value followed by a newline.",
    constraints: "1 <= n <= 200000; -1000000000 <= value <= 1000000000",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;long long x,ans=0;for(int i=0;i<n;i++){cin>>x;if(i==(n-1)/2)ans=x;}cout<<ans<<'\n';}`,
    tests: [
      { input: "4\n8 3 6 2\n", expectedOutput: "3\n", visibility: "SAMPLE" },
      { input: "5\n-4 9 2 7 1\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "1\n42\n", expectedOutput: "42\n", visibility: "HIDDEN" },
      { input: "2\n-8 9\n", expectedOutput: "-8\n", visibility: "HIDDEN" },
      { input: "6\n1 2 3 4 5 6\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: `10000\n${sequence(10000)}\n`, expectedOutput: "5000\n", visibility: "HIDDEN" },
      { input: "7\n1000000000 0 -1 -2 -3 -4 -5\n", expectedOutput: "-2\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-linked-012",
    slug: "remove-every-matching-node",
    title: "Remove Every Matching Node",
    difficulty: "MEDIUM",
    tags: ["linked-lists", "simulation"],
    timeLimitMs: 1500,
    statement: `Given a list and a target x, remove every node whose value equals x while preserving the order of the remaining nodes. Print the resulting length, then the remaining values on one line. For an empty result, print an empty second line.

Sample
Input
6
2 5 2 7 2 9
2
Output
3
5 7 9
Explanation: The three nodes equal to 2 are removed; the other nodes retain their order.`,
    inputFormat: "Line 1: n. Line 2: n values. Line 3: target x.",
    outputFormat: "Print the new length, then the remaining values separated by spaces.",
    constraints: "1 <= n <= 200000; every list value and x is in [-1000000000,1000000000].",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<long long>v;for(int i=0;i<n;i++){long long x;cin>>x;v.push_back(x);}long long target;cin>>target;vector<long long>r;for(long long x:v)if(x!=target)r.push_back(x);cout<<r.size()<<'\n';for(int i=0;i<(int)r.size();i++)cout<<r[i]<<(i+1==(int)r.size()?'\n':' ');if(r.empty())cout<<'\n';}`,
    tests: [
      { input: "6\n2 5 2 7 2 9\n2\n", expectedOutput: "3\n5 7 9\n", visibility: "SAMPLE" },
      { input: "4\n1 2 3 4\n8\n", expectedOutput: "4\n1 2 3 4\n", visibility: "SAMPLE" },
      { input: "1\n7\n7\n", expectedOutput: "0\n\n", visibility: "HIDDEN" },
      { input: "5\n3 3 1 3 2\n3\n", expectedOutput: "2\n1 2\n", visibility: "HIDDEN" },
      { input: "4\n-5 0 -5 1\n-5\n", expectedOutput: "2\n0 1\n", visibility: "HIDDEN" },
      { input: `30000\n${repeated(30000, "5")}\n5\n`, expectedOutput: "0\n\n", visibility: "HIDDEN" },
      { input: "5\n1 2 1 2 1\n2\n", expectedOutput: "3\n1 1 1\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-linked-013",
    slug: "alternate-ends-list-reordering",
    title: "Alternate-Ends List Reordering",
    difficulty: "MEDIUM",
    tags: ["linked-lists", "two-pointers"],
    timeLimitMs: 2000,
    statement: `Reorder the list by taking its first node, then its last node, then its second node, then its second-to-last node, continuing inward. Print the reordered length and values.

Sample
Input
5
1 2 3 4 5
Output
5
1 5 2 4 3
Explanation: The nodes are selected from alternating ends until the middle node remains.`,
    inputFormat: "The first line contains n; the second line contains n list values.",
    outputFormat: "Print n, then the reordered values on the next line.",
    constraints: "1 <= n <= 200000; -1000000000 <= value <= 1000000000",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<long long>a(n);for(auto&x:a)cin>>x;cout<<n<<'\n';bool first=true;for(int l=0,r=n-1;l<=r;){if(!first)cout<<' ';cout<<a[l++];first=false;if(l<=r){cout<<' '<<a[r--];}}cout<<'\n';}`,
    tests: [
      { input: "5\n1 2 3 4 5\n", expectedOutput: "5\n1 5 2 4 3\n", visibility: "SAMPLE" },
      { input: "4\n8 6 7 5\n", expectedOutput: "4\n8 5 6 7\n", visibility: "SAMPLE" },
      { input: "1\n-4\n", expectedOutput: "1\n-4\n", visibility: "HIDDEN" },
      { input: "2\n9 3\n", expectedOutput: "2\n9 3\n", visibility: "HIDDEN" },
      { input: "6\n1 2 3 4 5 6\n", expectedOutput: "6\n1 6 2 5 3 4\n", visibility: "HIDDEN" },
      { input: `9000\n${repeated(9000, "0")}\n`, expectedOutput: `9000\n${repeated(9000, "0")}\n`, visibility: "HIDDEN" },
      { input: "5\n1000000000 -1 0 1 -1000000000\n", expectedOutput: "5\n1000000000 -1000000000 -1 1 0\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-linked-014",
    slug: "reverse-complete-groups",
    title: "Reverse Complete Groups",
    difficulty: "HARD",
    tags: ["linked-lists", "pointers"],
    timeLimitMs: 2000,
    statement: `Partition the list from its head into consecutive groups of k nodes. Reverse every group containing exactly k nodes; leave a final shorter group unchanged. Print the resulting length and values.

Sample
Input
7 3
1 2 3 4 5 6 7
Output
7
3 2 1 6 5 4 7
Explanation: The first two groups of three are reversed and the last single node stays in place.`,
    inputFormat: "Line 1 contains n and k. Line 2 contains n values.",
    outputFormat: "Print n, followed by the transformed values on the next line.",
    constraints: "1 <= k <= n <= 200000; -1000000000 <= value <= 1000000000",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,k;if(!(cin>>n>>k))return 0;vector<long long>a(n);for(auto&x:a)cin>>x;for(int i=0;i+k<=n;i+=k)reverse(a.begin()+i,a.begin()+i+k);cout<<n<<'\n';for(int i=0;i<n;i++)cout<<a[i]<<(i+1==n?'\n':' ');}`,
    tests: [
      { input: "7 3\n1 2 3 4 5 6 7\n", expectedOutput: "7\n3 2 1 6 5 4 7\n", visibility: "SAMPLE" },
      { input: "6 2\n9 8 7 6 5 4\n", expectedOutput: "6\n8 9 6 7 4 5\n", visibility: "SAMPLE" },
      { input: "1 1\n5\n", expectedOutput: "1\n5\n", visibility: "HIDDEN" },
      { input: "5 4\n1 2 3 4 5\n", expectedOutput: "5\n4 3 2 1 5\n", visibility: "HIDDEN" },
      { input: "4 4\n-1 0 1 2\n", expectedOutput: "4\n2 1 0 -1\n", visibility: "HIDDEN" },
      { input: `10000 1\n${repeated(10000, "7")}\n`, expectedOutput: `10000\n${repeated(10000, "7")}\n`, visibility: "HIDDEN" },
      { input: "8 3\n1 2 3 4 5 6 7 8\n", expectedOutput: "8\n3 2 1 6 5 4 7 8\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-tree-011",
    slug: "height-of-a-preorder-tree",
    title: "Height of a Preorder Tree",
    difficulty: "EASY",
    tags: ["trees", "binary-trees", "recursion"],
    timeLimitMs: 1500,
    statement: `A binary tree is encoded in preorder: each node is its integer value, and each missing child is the token #. The first input integer n is the number of nodes; exactly 2n+1 preorder tokens follow. Print the height measured in nodes on the longest root-to-leaf path. An empty tree has height 0.

Sample
Input
3
8 3 # # 10 # #
Output
2
Explanation: The root 8 and either child form a longest path of two nodes.`,
    inputFormat: "First n, then exactly 2n+1 whitespace-separated tokens in preorder. Values are integers; # denotes null.",
    outputFormat: "Print the tree height in nodes.",
    constraints: "0 <= n <= 2000; -1000000000 <= node value <= 1000000000; the encoding must describe exactly one tree.",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int build(){string s;cin>>s;if(s=="#")return 0;int l=build(),r=build();return 1+max(l,r);}int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;cout<<build()<<'\n';}`,
    tests: [
      { input: "3\n8 3 # # 10 # #\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "0\n#\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "1\n-7 # #\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "3\n1 # 2 # 3 # #\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "4\n1 2 # # 3 4 # # #\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: `2000\n${rightChain(2000)}\n`, expectedOutput: "2000\n", visibility: "HIDDEN" },
      { input: "5\n0 -2 -3 # # -1 # # 4 # #\n", expectedOutput: "3\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-tree-012",
    slug: "bst-values-in-a-closed-range",
    title: "BST Values in a Closed Range",
    difficulty: "MEDIUM",
    tags: ["trees", "binary-search-tree", "recursion"],
    timeLimitMs: 2000,
    statement: `A strict binary search tree is encoded in preorder using integer node values and # for each missing child. Its n values are distinct; exactly 2n+1 tokens follow n. Given L and R, count nodes whose values lie in the inclusive interval [L,R]. If L>R the answer is zero. Use the BST ordering to skip subtrees that cannot contain an answer.

Sample
Input
5 4 7
5 3 # # 8 7 # # 9 # #
Output
2
Explanation: The encoded values are 5, 3, 8, 7, and 9; only 5 and 7 are in [4,7].`,
    inputFormat: "Line 1 contains n, L, and R. The next 2n+1 tokens encode the tree in preorder; # means null.",
    outputFormat: "Print the number of nodes in [L,R].",
    constraints: "0 <= n <= 200000; node values are distinct; -1000000000 <= value,L,R <= 1000000000; encoding is a valid strict BST.",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long L,R;if(!(cin>>n>>L>>R))return 0;vector<long long>v(n);vector<int>l(n,-1),r(n,-1);stack<pair<int,int>>slots;slots.push({-1,0});int root=-1,used=0;for(int z=0;z<2*n+1;z++){string s;cin>>s;pair<int,int>slot=slots.top();slots.pop();int p=slot.first,side=slot.second;if(s=="#")continue;int u=used++;v[u]=stoll(s);if(p<0)root=u;else if(side==0)l[p]=u;else r[p]=u;slots.push({u,1});slots.push({u,0});}long long ans=0;if(L<=R&&root>=0){stack<int>st;st.push(root);while(!st.empty()){int u=st.top();st.pop();if(v[u]<L){if(r[u]>=0)st.push(r[u]);}else if(v[u]>R){if(l[u]>=0)st.push(l[u]);}else{ans++;if(l[u]>=0)st.push(l[u]);if(r[u]>=0)st.push(r[u]);}}}cout<<ans<<'\n';}`,
    tests: [
      { input: "5 4 7\n5 3 # # 8 7 # # 9 # #\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "3 0 10\n4 2 # # 6 # #\n", expectedOutput: "3\n", visibility: "SAMPLE" },
      { input: "0 -1 1\n#\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "1 5 5\n5 # #\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "5 6 2\n4 2 # # 7 6 # # 9 # #\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: `5000 2500 2502\n${balancedBstPreorder(1, 5000)}\n`, expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "6 -3 3\n0 -4 # -2 # # 5 3 # # 8 # #\n", expectedOutput: "3\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-tree-013",
    slug: "sum-of-binary-tree-leaves",
    title: "Sum of Binary Tree Leaves",
    difficulty: "MEDIUM",
    tags: ["trees", "binary-trees", "dfs"],
    timeLimitMs: 1500,
    statement: `Read a binary tree in preorder, where integer tokens are node values and # represents a missing child. The first integer n gives the node count, followed by exactly 2n+1 encoding tokens. Print the sum of values at leaf nodes. The empty tree has leaf sum zero.

Sample
Input
5
4 2 # # 7 6 # # 9 # #
Output
17
Explanation: The leaves are 2, 6, and 9; their sum is 17.`,
    inputFormat: "First n, then the 2n+1 preorder tokens; # denotes a missing child.",
    outputFormat: "Print the sum of leaf values.",
    constraints: "0 <= n <= 2000; -1000000000 <= node value <= 1000000000; encoding is valid.",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;struct N{long long v;N*l,*r;};N*read(){string s;cin>>s;if(s=="#")return nullptr;N*p=new N{stoll(s),nullptr,nullptr};p->l=read();p->r=read();return p;}long long sum(N*p){if(!p)return 0;if(!p->l&&!p->r)return p->v;return sum(p->l)+sum(p->r);}int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;N*p=read();cout<<sum(p)<<'\n';}`,
    tests: [
      { input: "5\n4 2 # # 7 6 # # 9 # #\n", expectedOutput: "17\n", visibility: "SAMPLE" },
      { input: "0\n#\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "1\n-9 # #\n", expectedOutput: "-9\n", visibility: "HIDDEN" },
      { input: "3\n1 # 2 # 3 # #\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "3\n0 -5 # # 0 # #\n", expectedOutput: "-5\n", visibility: "HIDDEN" },
      { input: `2000\n${rightChain(2000, 1)}\n`, expectedOutput: "2000\n", visibility: "HIDDEN" },
      { input: "7\n1 2 4 # # 5 # # 3 6 # # 7 # #\n", expectedOutput: "22\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-tree-014",
    slug: "validate-strict-bst-order",
    title: "Validate Strict BST Order",
    difficulty: "MEDIUM",
    tags: ["trees", "binary-search-tree", "dfs"],
    timeLimitMs: 2000,
    statement: `A binary tree is encoded in preorder, with # for null children. Determine whether it is a strict binary search tree: every value in a node's left subtree is smaller, and every value in its right subtree is larger. Duplicate values are therefore invalid. The first integer n is followed by exactly 2n+1 encoding tokens.

Sample
Input
3
5 2 # # 8 # #
Output
YES
Explanation: 2 is below 5 and 8 is above 5, satisfying strict BST ordering.`,
    inputFormat: "First n, then 2n+1 preorder tokens; # denotes a missing child.",
    outputFormat: "Print YES for a strict BST, otherwise NO.",
    constraints: "0 <= n <= 2000; -1000000000 <= node value <= 1000000000; encoding is a valid binary tree.",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;bool read(long long lo,long long hi){string s;cin>>s;if(s=="#")return true;long long x=stoll(s);bool a=read(lo,x),b=read(x,hi);return a&&b&&x>lo&&x<hi;}int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;cout<<(read(LLONG_MIN,LLONG_MAX)?"YES":"NO")<<'\n';}`,
    tests: [
      { input: "3\n5 2 # # 8 # #\n", expectedOutput: "YES\n", visibility: "SAMPLE" },
      { input: "3\n5 5 # # 8 # #\n", expectedOutput: "NO\n", visibility: "SAMPLE" },
      { input: "0\n#\n", expectedOutput: "YES\n", visibility: "HIDDEN" },
      { input: "1\n-1000000000 # #\n", expectedOutput: "YES\n", visibility: "HIDDEN" },
      { input: "3\n10 5 # # 7 # #\n", expectedOutput: "NO\n", visibility: "HIDDEN" },
      { input: `2000\n${balancedBstPreorder(1, 2000)}\n`, expectedOutput: "YES\n", visibility: "HIDDEN" },
      { input: "5\n0 -4 # # 8 3 # # 9 # #\n", expectedOutput: "YES\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-tree-015",
    slug: "binary-tree-diameter-in-edges",
    title: "Binary Tree Diameter in Edges",
    difficulty: "HARD",
    tags: ["trees", "dfs", "tree-dp"],
    timeLimitMs: 3000,
    statement: `The binary tree is given by preorder tokens: integer values for nodes and # for missing children, preceded by n and followed by exactly 2n+1 tokens. Its diameter is the maximum number of edges on a path between any two nodes. A tree with zero or one node has diameter zero.

Sample
Input
5
1 2 4 # # # 3 # 5 # #
Output
4
Explanation: The path from node 4 to node 5 contains four edges, the longest in this tree.`,
    inputFormat: "First n, then exactly 2n+1 preorder tokens; # denotes null.",
    outputFormat: "Print the diameter measured in edges.",
    constraints: "0 <= n <= 200000; -1000000000 <= node value <= 1000000000; encoding is a valid tree.",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<int>l(n,-1),r(n,-1);stack<pair<int,int>>slots;slots.push({-1,0});int root=-1,used=0;for(int z=0;z<2*n+1;z++){string s;cin>>s;pair<int,int>slot=slots.top();slots.pop();int p=slot.first,side=slot.second;if(s=="#")continue;int u=used++;if(p<0)root=u;else if(side==0)l[p]=u;else r[p]=u;slots.push({u,1});slots.push({u,0});}vector<int>order;if(root>=0){vector<int>st{root};while(!st.empty()){int u=st.back();st.pop_back();order.push_back(u);if(l[u]>=0)st.push_back(l[u]);if(r[u]>=0)st.push_back(r[u]);}}vector<int>h(n);int best=0;for(int i=(int)order.size()-1;i>=0;i--){int u=order[i],a=l[u]<0?0:h[l[u]],b=r[u]<0?0:h[r[u]];best=max(best,a+b);h[u]=1+max(a,b);}cout<<best<<'\n';}`,
    tests: [
      { input: "5\n1 2 4 # # # 3 # 5 # #\n", expectedOutput: "4\n", visibility: "SAMPLE" },
      { input: "0\n#\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "1\n-1 # #\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "4\n1 2 # # 3 4 # # #\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "5\n1 2 3 # # # 4 5 # # #\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: `3000\n${heapPreorder(3000)}\n`, expectedOutput: "21\n", visibility: "HIDDEN" },
      { input: "7\n1 2 4 # # 5 # # 3 6 # # 7 # #\n", expectedOutput: "4\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-tree-016",
    slug: "nodes-at-exact-distance",
    title: "Nodes at Exact Distance",
    difficulty: "HARD",
    tags: ["trees", "bfs", "graphs"],
    timeLimitMs: 4000,
    statement: `A binary tree has distinct integer values and is encoded in preorder using # for null children, after a first-line node count n. After the 2n+1 encoding tokens, two integers target and k follow. Count nodes whose undirected tree distance from the node with value target is exactly k. Distance is the number of edges. The target is guaranteed to occur.

Sample
Input
5
1 2 4 # # # 3 # 5 # #
2 2
Output
2
Explanation: From node 2, its parent 1 and child 4 are each one edge away.`,
    inputFormat: "First n, then 2n+1 preorder tokens; the final line contains target and k.",
    outputFormat: "Print the number of nodes at distance k.",
    constraints: "1 <= n <= 200000; values are distinct; -1000000000 <= value <= 1000000000; 0 <= k <= n-1.",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<int>v(n),l(n,-1),r(n,-1),p(n,-1);unordered_map<int,int>by;stack<pair<int,int>>slots;slots.push({-1,0});int root=-1,used=0;for(int z=0;z<2*n+1;z++){string s;cin>>s;pair<int,int>slot=slots.top();slots.pop();int par=slot.first,side=slot.second;if(s=="#")continue;int u=used++;v[u]=stoi(s);by[v[u]]=u;if(par<0)root=u;else{p[u]=par;if(side==0)l[par]=u;else r[par]=u;}slots.push({u,1});slots.push({u,0});}int target,k;cin>>target>>k;vector<int>d(n,-1);queue<int>q;int start=by[target];d[start]=0;q.push(start);int ans=0;while(!q.empty()){int u=q.front();q.pop();if(d[u]==k){ans++;continue;}for(int x:{l[u],r[u],p[u]})if(x>=0&&d[x]<0)d[x]=d[u]+1,q.push(x);}cout<<ans<<'\n';}`,
    tests: [
      { input: "5\n1 2 4 # # # 3 # 5 # #\n2 1\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "3\n8 4 # # 12 # #\n8 1\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "1\n9 # #\n9 0\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "3\n1 # 2 # 3 # #\n1 2\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "5\n1 2 # # 3 4 # # 5 # #\n4 3\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: `3000\n${heapPreorder(3000)}\n1 2\n`, expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: "7\n10 5 2 # # 7 # # 15 12 # # 20 # #\n5 2\n", expectedOutput: "1\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-graph-011",
    slug: "undirected-vertex-degrees",
    title: "Undirected Vertex Degrees",
    difficulty: "EASY",
    tags: ["graphs", "degree", "implementation"],
    timeLimitMs: 1500,
    statement: `Given a simple undirected graph with vertices 1 through n, print the degree of every vertex in increasing vertex order. A degree is the number of incident edges.

Sample
Input
4 3
1 2
2 3
2 4
Output
4
1 3 1 1
Explanation: Vertex 2 touches all three edges; each other vertex touches one.`,
    inputFormat: "The first line contains n and m. Each of the next m lines contains distinct endpoints u and v.",
    outputFormat: "Print n, then n space-separated degrees in vertex order.",
    constraints: "1 <= n <= 200000; 0 <= m <= min(200000,n(n-1)/2); 1 <= u,v <= n; u != v; no edge is repeated.",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,m;if(!(cin>>n>>m))return 0;vector<int>d(n);while(m--){int u,v;cin>>u>>v;d[u-1]++;d[v-1]++;}cout<<n<<'\n';for(int i=0;i<n;i++)cout<<d[i]<<(i+1==n?'\n':' ');}`,
    tests: [
      { input: "4 3\n1 2\n2 3\n2 4\n", expectedOutput: "4\n1 3 1 1\n", visibility: "SAMPLE" },
      { input: "3 0\n", expectedOutput: "3\n0 0 0\n", visibility: "SAMPLE" },
      { input: "1 0\n", expectedOutput: "1\n0\n", visibility: "HIDDEN" },
      { input: "5 4\n1 2\n2 3\n3 4\n4 5\n", expectedOutput: "5\n1 2 2 2 1\n", visibility: "HIDDEN" },
      { input: "4 6\n1 2\n1 3\n1 4\n2 3\n2 4\n3 4\n", expectedOutput: "4\n3 3 3 3\n", visibility: "HIDDEN" },
      { input: `6000 5999\n${pathEdges(6000)}\n`, expectedOutput: pathDegreeOutput(6000), visibility: "HIDDEN" },
      { input: "5 2\n1 5\n2 4\n", expectedOutput: "5\n1 1 0 1 1\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-graph-012",
    slug: "vertices-reachable-from-source",
    title: "Vertices Reachable from a Source",
    difficulty: "MEDIUM",
    tags: ["graphs", "bfs", "reachability"],
    timeLimitMs: 2500,
    statement: `Given a simple undirected graph and a source s, find all vertices reachable from s. Print the count followed by their vertex numbers in increasing order.

Sample
Input
5 3 2
1 2
2 3
4 5
Output
3
1 2 3
Explanation: Starting at 2 reaches 1 and 3, while the separate component {4,5} is unreachable.`,
    inputFormat: "Line 1 contains n, m, and s; the next m lines each contain one undirected edge u v.",
    outputFormat: "Print the reachable count, then their sorted vertex numbers.",
    constraints: "1 <= n <= 200000; 0 <= m <= 200000; vertices are 1-indexed; no loops or repeated edges.",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,m,s;if(!(cin>>n>>m>>s))return 0;vector<vector<int>>g(n);while(m--){int u,v;cin>>u>>v;--u;--v;g[u].push_back(v);g[v].push_back(u);}vector<char>seen(n);queue<int>q;q.push(s-1);seen[s-1]=1;while(!q.empty()){int u=q.front();q.pop();for(int v:g[u])if(!seen[v])seen[v]=1,q.push(v);}vector<int>ans;for(int i=0;i<n;i++)if(seen[i])ans.push_back(i+1);cout<<ans.size()<<'\n';for(int i=0;i<(int)ans.size();i++)cout<<ans[i]<<(i+1==(int)ans.size()?'\n':' ');}`,
    tests: [
      { input: "5 3 2\n1 2\n2 3\n4 5\n", expectedOutput: "3\n1 2 3\n", visibility: "SAMPLE" },
      { input: "4 2 4\n1 2\n2 3\n", expectedOutput: "1\n4\n", visibility: "SAMPLE" },
      { input: "1 0 1\n", expectedOutput: "1\n1\n", visibility: "HIDDEN" },
      { input: "6 5 1\n1 2\n2 3\n3 4\n4 5\n5 6\n", expectedOutput: "6\n1 2 3 4 5 6\n", visibility: "HIDDEN" },
      { input: "6 3 3\n1 2\n3 4\n5 6\n", expectedOutput: "2\n3 4\n", visibility: "HIDDEN" },
      { input: `5000 4999 1\n${pathEdges(5000)}\n`, expectedOutput: `5000\n${vertexLine(5000)}\n`, visibility: "HIDDEN" },
      { input: "5 4 5\n1 2\n2 3\n3 4\n4 5\n", expectedOutput: "5\n1 2 3 4 5\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-graph-013",
    slug: "bipartite-graph-check",
    title: "Bipartite Graph Check",
    difficulty: "MEDIUM",
    tags: ["graphs", "bfs", "coloring"],
    timeLimitMs: 2500,
    statement: `Determine whether every connected component of a simple undirected graph can be colored with two colors so that each edge joins different colors. Isolated vertices are valid components.

Sample
Input
4 4
1 2
2 3
3 4
4 1
Output
YES
Explanation: The cycle has even length, so alternating two colors around it is consistent.`,
    inputFormat: "The first line contains n and m. The next m lines contain undirected edges u v.",
    outputFormat: "Print YES if the graph is bipartite, otherwise NO.",
    constraints: "1 <= n <= 200000; 0 <= m <= 200000; 1 <= u,v <= n; no loops or repeated edges.",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,m;if(!(cin>>n>>m))return 0;vector<vector<int>>g(n);while(m--){int u,v;cin>>u>>v;--u;--v;g[u].push_back(v);g[v].push_back(u);}vector<int>c(n,-1);bool ok=true;for(int s=0;s<n;s++)if(c[s]<0){queue<int>q;q.push(s);c[s]=0;while(!q.empty()){int u=q.front();q.pop();for(int v:g[u])if(c[v]<0)c[v]=c[u]^1,q.push(v);else if(c[v]==c[u])ok=false;}}cout<<(ok?"YES":"NO")<<'\n';}`,
    tests: [
      { input: "4 4\n1 2\n2 3\n3 4\n4 1\n", expectedOutput: "YES\n", visibility: "SAMPLE" },
      { input: "3 3\n1 2\n2 3\n3 1\n", expectedOutput: "NO\n", visibility: "SAMPLE" },
      { input: "1 0\n", expectedOutput: "YES\n", visibility: "HIDDEN" },
      { input: "5 4\n1 2\n2 3\n3 4\n4 5\n", expectedOutput: "YES\n", visibility: "HIDDEN" },
      { input: "6 4\n1 2\n2 3\n3 1\n4 5\n", expectedOutput: "NO\n", visibility: "HIDDEN" },
      { input: `5000 4999\n${pathEdges(5000)}\n`, expectedOutput: "YES\n", visibility: "HIDDEN" },
      { input: "6 0\n", expectedOutput: "YES\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-graph-014",
    slug: "shortest-paths-and-their-count",
    title: "Shortest Paths and Their Count",
    difficulty: "MEDIUM",
    tags: ["graphs", "bfs", "shortest-path"],
    timeLimitMs: 3000,
    statement: `In a simple undirected unweighted graph, find the shortest distance from s to t and the number of distinct shortest paths. Two paths are distinct if their vertex sequences differ. Print the count modulo 1000000007. If t is unreachable, print -1 0.

Sample
Input
5 5 1 5
1 2
1 3
2 4
3 4
4 5
Output
3 2
Explanation: Both 1-2-4-5 and 1-3-4-5 have length three.`,
    inputFormat: "Line 1 contains n, m, s, t. Each following line contains an undirected edge u v.",
    outputFormat: "Print shortest distance and number of shortest paths, or -1 0.",
    constraints: "1 <= n <= 200000; 0 <= m <= 200000; no loops or repeated edges.",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;const long long M=1000000007;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,m,s,t;if(!(cin>>n>>m>>s>>t))return 0;vector<vector<int>>g(n);while(m--){int u,v;cin>>u>>v;--u;--v;g[u].push_back(v);g[v].push_back(u);}vector<int>d(n,-1);vector<long long>w(n);queue<int>q;d[s-1]=0;w[s-1]=1;q.push(s-1);while(!q.empty()){int u=q.front();q.pop();for(int v:g[u])if(d[v]<0)d[v]=d[u]+1,w[v]=w[u],q.push(v);else if(d[v]==d[u]+1)w[v]=(w[v]+w[u])%M;}cout<<d[t-1]<<' '<<(d[t-1]<0?0:w[t-1])<<'\n';}`,
    tests: [
      { input: "5 5 1 5\n1 2\n1 3\n2 4\n3 4\n4 5\n", expectedOutput: "3 2\n", visibility: "SAMPLE" },
      { input: "3 1 1 3\n1 2\n", expectedOutput: "-1 0\n", visibility: "SAMPLE" },
      { input: "1 0 1 1\n", expectedOutput: "0 1\n", visibility: "HIDDEN" },
      { input: "4 3 1 4\n1 2\n2 3\n3 4\n", expectedOutput: "3 1\n", visibility: "HIDDEN" },
      { input: "6 6 1 6\n1 2\n1 3\n2 4\n3 4\n4 5\n5 6\n", expectedOutput: "4 2\n", visibility: "HIDDEN" },
      { input: `6000 5999 1 6000\n${pathEdges(6000)}\n`, expectedOutput: "5999 1\n", visibility: "HIDDEN" },
      { input: "4 2 1 4\n1 2\n3 4\n", expectedOutput: "-1 0\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-graph-015",
    slug: "lexicographically-smallest-topological-order",
    title: "Lexicographically Smallest Topological Order",
    difficulty: "HARD",
    tags: ["graphs", "topological-sort", "priority-queue"],
    timeLimitMs: 3000,
    statement: `Given a directed graph, print its lexicographically smallest topological ordering: among currently available zero-indegree vertices, always choose the smallest label. If the graph contains a directed cycle, print CYCLE instead. Edges are simple and directed.

Sample
Input
4 3
1 3
2 3
3 4
Output
1 2 3 4
Explanation: Initially 1 and 2 are available; choosing 1 first gives the smallest valid order.`,
    inputFormat: "The first line contains n and m; each of the next m lines is a directed edge u v.",
    outputFormat: "Print the lexicographically smallest order, or CYCLE.",
    constraints: "1 <= n <= 200000; 0 <= m <= 200000; no self-loops or repeated directed edges.",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,m;if(!(cin>>n>>m))return 0;vector<vector<int>>g(n);vector<int>d(n);while(m--){int u,v;cin>>u>>v;--u;--v;g[u].push_back(v);d[v]++;}priority_queue<int,vector<int>,greater<int>>q;for(int i=0;i<n;i++)if(!d[i])q.push(i);vector<int>ans;while(!q.empty()){int u=q.top();q.pop();ans.push_back(u+1);for(int v:g[u])if(--d[v]==0)q.push(v);}if((int)ans.size()!=n)cout<<"CYCLE\n";else{for(int i=0;i<n;i++)cout<<ans[i]<<(i+1==n?'\n':' ');}}`,
    tests: [
      { input: "4 3\n1 3\n2 3\n3 4\n", expectedOutput: "1 2 3 4\n", visibility: "SAMPLE" },
      { input: "3 3\n1 2\n2 3\n3 1\n", expectedOutput: "CYCLE\n", visibility: "SAMPLE" },
      { input: "1 0\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "4 0\n", expectedOutput: "1 2 3 4\n", visibility: "HIDDEN" },
      { input: "5 4\n1 3\n2 3\n3 4\n3 5\n", expectedOutput: "1 2 3 4 5\n", visibility: "HIDDEN" },
      { input: `5000 4999\n${pathEdges(5000)}\n`, expectedOutput: `${vertexLine(5000)}\n`, visibility: "HIDDEN" },
      { input: "4 4\n1 2\n2 3\n3 4\n4 2\n", expectedOutput: "CYCLE\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-graph-016",
    slug: "minimum-arcs-for-strong-connectivity",
    title: "Minimum Arcs for Strong Connectivity",
    difficulty: "HARD",
    tags: ["graphs", "strongly-connected-components", "dfs"],
    timeLimitMs: 5000,
    statement: `A directed graph is strongly connected if every vertex can reach every other vertex. Find the minimum number of directed edges that must be added to make the graph strongly connected. If it is already strongly connected, print 0. Added edges may connect any ordered pair of vertices.

Sample
Input
4 3
1 2
2 3
3 4
Output
1
Explanation: Adding an edge from 4 back to 1 closes the chain into a strongly connected graph.`,
    inputFormat: "The first line contains n and m; each of the next m lines is a directed edge u v.",
    outputFormat: "Print the minimum number of additional directed edges.",
    constraints: "1 <= n <= 200000; 0 <= m <= 200000; endpoints are in [1,n]; edges may be self-loops.",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,m;if(!(cin>>n>>m))return 0;vector<vector<int>>g(n),rg(n);while(m--){int u,v;cin>>u>>v;--u;--v;g[u].push_back(v);rg[v].push_back(u);}vector<char>vis(n);vector<int>order;for(int s=0;s<n;s++)if(!vis[s]){vector<pair<int,int>>st{{s,0}};vis[s]=1;while(!st.empty()){int u=st.back().first;int&i=st.back().second;if(i<(int)g[u].size()){int v=g[u][i++];if(!vis[v])vis[v]=1,st.push_back({v,0});}else{order.push_back(u);st.pop_back();}}}vector<int>c(n,-1);int k=0;for(int i=n-1;i>=0;i--)if(c[order[i]]<0){stack<int>st;st.push(order[i]);c[order[i]]=k;while(!st.empty()){int u=st.top();st.pop();for(int v:rg[u])if(c[v]<0)c[v]=k,st.push(v);}k++;}if(k==1){cout<<0<<'\n';return 0;}vector<int>in(k),out(k);for(int u=0;u<n;u++)for(int v:g[u])if(c[u]!=c[v])out[c[u]]=1,in[c[v]]=1;int a=0,b=0;for(int i=0;i<k;i++){a+=!in[i];b+=!out[i];}cout<<max(a,b)<<'\n';}`,
    tests: [
      { input: "4 3\n1 2\n2 3\n3 4\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "3 3\n1 2\n2 3\n3 1\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "1 0\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "4 0\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: "4 4\n1 2\n2 1\n3 4\n4 3\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: `6000 5999\n${pathEdges(6000)}\n`, expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "5 5\n1 2\n2 3\n3 1\n3 4\n4 5\n", expectedOutput: "1\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-dp-011",
    slug: "count-one-or-two-step-climbs",
    title: "Count One-or-Two-Step Climbs",
    difficulty: "EASY",
    tags: ["dynamic-programming", "combinatorics"],
    timeLimitMs: 1500,
    statement: `A staircase has n steps. Each move climbs either one or two steps, and the final move must land exactly on step n. Count the possible move sequences modulo 1000000007. There is one empty sequence when n=0.

Sample
Input
5
Output
8
Explanation: The eight sequences are counted by the recurrence ways[n]=ways[n-1]+ways[n-2], with ways[0]=ways[1]=1.`,
    inputFormat: "One integer n.",
    outputFormat: "Print the number of sequences modulo 1000000007.",
    constraints: "0 <= n <= 1000000",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;const long long M=1000000007;long long a=1,b=1;if(n==0){cout<<1<<'\n';return 0;}for(int i=2;i<=n;i++){long long c=(a+b)%M;a=b;b=c;}cout<<b<<'\n';}`,
    tests: [
      { input: "5\n", expectedOutput: "8\n", visibility: "SAMPLE" },
      { input: "0\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "1\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "2\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "10\n", expectedOutput: "89\n", visibility: "HIDDEN" },
      { input: "1000000\n", expectedOutput: "534400663\n", visibility: "HIDDEN" },
      { input: "45\n", expectedOutput: "836311896\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-dp-012",
    slug: "fewest-coins-for-an-amount",
    title: "Fewest Coins for an Amount",
    difficulty: "MEDIUM",
    tags: ["dynamic-programming", "coin-change"],
    timeLimitMs: 2500,
    statement: `You have unlimited coins of each listed positive denomination. Find the minimum number of coins whose values sum to amount A. Print -1 if no combination exists.

Sample
Input
3 6
1 3 4
Output
2
Explanation: The amount 6 is made with two coins of value 3; no single coin has value 6.`,
    inputFormat: "Line 1 contains denomination count n and amount A. Line 2 contains n distinct positive denominations.",
    outputFormat: "Print the minimum number of coins, or -1 if impossible.",
    constraints: "1 <= n <= 100; 0 <= A <= 100000; 1 <= denomination <= 100000",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,A;if(!(cin>>n>>A))return 0;vector<int>c(n);for(int&x:c)cin>>x;const int INF=1e9;vector<int>dp(A+1,INF);dp[0]=0;for(int x=1;x<=A;x++)for(int coin:c)if(coin<=x&&dp[x-coin]!=INF)dp[x]=min(dp[x],dp[x-coin]+1);cout<<(dp[A]==INF?-1:dp[A])<<'\n';}`,
    tests: [
      { input: "3 6\n1 3 4\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "2 7\n2 4\n", expectedOutput: "-1\n", visibility: "SAMPLE" },
      { input: "1 0\n7\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "1 12\n3\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: "4 11\n1 5 6 9\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "3 100000\n1 3 4\n", expectedOutput: "25000\n", visibility: "HIDDEN" },
      { input: "3 6\n4 5 7\n", expectedOutput: "-1\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-dp-013",
    slug: "longest-strictly-increasing-subsequence-length",
    title: "Longest Strictly Increasing Subsequence Length",
    difficulty: "MEDIUM",
    tags: ["dynamic-programming", "binary-search", "sequences"],
    timeLimitMs: 2500,
    statement: `Find the length of the longest subsequence whose values are strictly increasing. A subsequence keeps the original relative order but may skip elements.

Sample
Input
8
10 9 2 5 3 7 101 18
Output
4
Explanation: One longest subsequence is 2, 3, 7, 18.`,
    inputFormat: "The first line contains n; the second line contains n signed integers.",
    outputFormat: "Print the maximum increasing-subsequence length.",
    constraints: "1 <= n <= 200000; -1000000000 <= ai <= 1000000000",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<int>tails;for(int i=0,x;i<n;i++){cin>>x;auto it=lower_bound(tails.begin(),tails.end(),x);if(it==tails.end())tails.push_back(x);else *it=x;}cout<<tails.size()<<'\n';}`,
    tests: [
      { input: "8\n10 9 2 5 3 7 101 18\n", expectedOutput: "4\n", visibility: "SAMPLE" },
      { input: "5\n5 4 3 2 1\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "1\n-1000000000\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "6\n2 2 2 2 2 2\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "7\n1 3 2 4 3 5 6\n", expectedOutput: "5\n", visibility: "HIDDEN" },
      { input: `10000\n${sequence(10000)}\n`, expectedOutput: "10000\n", visibility: "HIDDEN" },
      { input: "6\n-5 -4 -3 -2 -1 0\n", expectedOutput: "6\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-dp-014",
    slug: "grid-path-count-with-blocks",
    title: "Grid Path Count with Blocks",
    difficulty: "MEDIUM",
    tags: ["dynamic-programming", "grids"],
    timeLimitMs: 4000,
    statement: `A grid cell is either open (.) or blocked (#). Starting at the upper-left cell, count paths to the lower-right cell using only moves one cell right or one cell down. A path may not enter a blocked cell. Print the count modulo 1000000007. If start or destination is blocked, the answer is zero.

Sample
Input
3 4
....
.#..
....
Output
4
Explanation: The obstacle removes paths that pass through row 2, column 2; four monotone routes remain.`,
    inputFormat: "The first line contains n and m; the next n lines are strings of m characters, each . or #.",
    outputFormat: "Print the number of valid paths modulo 1000000007.",
    constraints: "1 <= n,m <= 2000; n*m <= 4000000",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,m;if(!(cin>>n>>m))return 0;const int M=1000000007;vector<int>dp(m);for(int i=0;i<n;i++){string s;cin>>s;for(int j=0;j<m;j++){if(s[j]=='#')dp[j]=0;else if(i==0&&j==0)dp[j]=1;else if(j)dp[j]=(dp[j]+dp[j-1])%M;}}cout<<dp[m-1]<<'\n';}`,
    tests: [
      { input: "3 4\n....\n.#..\n....\n", expectedOutput: "4\n", visibility: "SAMPLE" },
      { input: "2 2\n.#\n..\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "1 1\n.\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "1 1\n#\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "3 3\n...\n...\n...\n", expectedOutput: "6\n", visibility: "HIDDEN" },
      { input: openGrid(250, 250), expectedOutput: "894679701\n", visibility: "HIDDEN" },
      { input: "3 4\n...#\n...#\n...#\n", expectedOutput: "0\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-dp-015",
    slug: "optimal-subset-value-and-count",
    title: "Optimal Subset Value and Count",
    difficulty: "HARD",
    tags: ["dynamic-programming", "knapsack"],
    timeLimitMs: 4000,
    statement: `Each of n distinct items has a positive weight and a nonnegative value. Choose any subset with total weight at most W. Print the maximum total value, then the number of different subsets attaining that value modulo 1000000007. Items are distinct even if their weights and values match.

Sample
Input
4 5
2 3
3 4
4 5
1 1
Output
7 1
Explanation: Taking the first two items has weight 5 and value 7, the unique optimal subset.`,
    inputFormat: "The first line contains n and W. Each of the next n lines contains an item's weight and value.",
    outputFormat: "Print maximum value and the number of subsets attaining it modulo 1000000007.",
    constraints: "1 <= n <= 500; 0 <= W <= 5000; 1 <= weight <= 5000; 0 <= value <= 1000000000",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;const long long M=1000000007;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,W;if(!(cin>>n>>W))return 0;vector<long long>best(W+1,-1),ways(W+1);best[0]=0;ways[0]=1;for(int i=0;i<n;i++){int w;long long v;cin>>w>>v;for(int c=W;c>=w;c--)if(best[c-w]>=0){long long cand=best[c-w]+v;if(cand>best[c])best[c]=cand,ways[c]=ways[c-w];else if(cand==best[c])ways[c]=(ways[c]+ways[c-w])%M;}}long long opt=*max_element(best.begin(),best.end()),cnt=0;for(int c=0;c<=W;c++)if(best[c]==opt)cnt=(cnt+ways[c])%M;cout<<opt<<' '<<cnt<<'\n';}`,
    tests: [
      { input: "4 5\n2 3\n3 4\n4 5\n1 1\n", expectedOutput: "7 1\n", visibility: "SAMPLE" },
      { input: "3 2\n1 1\n1 1\n2 2\n", expectedOutput: "2 2\n", visibility: "SAMPLE" },
      { input: "1 0\n1 9\n", expectedOutput: "0 1\n", visibility: "HIDDEN" },
      { input: "2 2\n1 0\n2 0\n", expectedOutput: "0 3\n", visibility: "HIDDEN" },
      { input: "4 3\n2 5\n3 5\n1 2\n1 3\n", expectedOutput: "8 1\n", visibility: "HIDDEN" },
      { input: `500 5000\n${repeatedLines(500, "1 1")}\n`, expectedOutput: "500 1\n", visibility: "HIDDEN" },
      { input: "3 5\n2 4\n3 6\n5 10\n", expectedOutput: "10 2\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-dp-016",
    slug: "matrix-chain-minimum-multiplication-cost",
    title: "Matrix-Chain Minimum Multiplication Cost",
    difficulty: "HARD",
    tags: ["dynamic-programming", "matrix-chain"],
    timeLimitMs: 10000,
    statement: `There are n matrices in order. Matrix i has dimensions d[i-1] by d[i], so adjacent matrices can be multiplied. Choose parenthesization to minimize the total number of scalar multiplications. Print this minimum; the matrix order cannot be changed.

Sample
Input
4
40 20 30 10 30
Output
26000
Explanation: Parenthesizing as (A1(A2A3))A4 costs 40*20*30 + 40*30*10 + 40*10*30 = 26000.`,
    inputFormat: "The first line contains n, the matrix count; the second line contains n+1 positive dimensions.",
    outputFormat: "Print the minimum scalar multiplication count as a 64-bit integer.",
    constraints: "1 <= n <= 400; 1 <= every dimension <= 1000",
    referenceSolution: String.raw`    #include <algorithm>
    #include <climits>
    #include <functional>
    #include <iostream>
    #include <queue>
    #include <stack>
    #include <string>
    #include <unordered_map>
    #include <unordered_set>
    #include <utility>
    #include <vector>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<long long>d(n+1);for(auto&x:d)cin>>x;const long long INF=LLONG_MAX/4;vector<vector<long long>>dp(n,vector<long long>(n));for(int len=2;len<=n;len++)for(int l=0;l+len<=n;l++){int r=l+len-1;dp[l][r]=INF;for(int k=l;k<r;k++)dp[l][r]=min(dp[l][r],dp[l][k]+dp[k+1][r]+d[l]*d[k+1]*d[r+1]);}cout<<dp[0][n-1]<<'\n';}`,
    tests: [
      { input: "4\n40 20 30 10 30\n", expectedOutput: "26000\n", visibility: "SAMPLE" },
      { input: "1\n7 9\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "2\n10 20 30\n", expectedOutput: "6000\n", visibility: "HIDDEN" },
      { input: "3\n10 100 5 50\n", expectedOutput: "7500\n", visibility: "HIDDEN" },
      { input: "4\n1 1 1 1 1\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: `400\n${repeated(401, "1")}\n`, expectedOutput: "399\n", visibility: "HIDDEN" },
      { input: "3\n1000 1000 1000 1000\n", expectedOutput: "2000000000\n", visibility: "HIDDEN" },
    ],
  }),
];
