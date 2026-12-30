import {
  authoredProblem,
  type CodeVectorAuthoredProblem,
  type CodeVectorAuthoredProblemInput,
} from "./codevector-problem-authoring";

type ProblemSpec = Omit<CodeVectorAuthoredProblemInput, "statement"> & {
  description: string;
  sampleExplanation: string;
};

function problem(spec: ProblemSpec): CodeVectorAuthoredProblem {
  const { description, sampleExplanation, ...input } = spec;
  const statement = `${description}

Input
${input.inputFormat}

Output
${input.outputFormat}

Sample Input
${input.tests[0].input}
Sample Output
${input.tests[0].expectedOutput}

Explanation
${sampleExplanation}

Constraints
${input.constraints}`;
  return authoredProblem({ ...input, statement });
}

export const expandedProblemsB: CodeVectorAuthoredProblem[] = [
  problem({
    externalId: "cv-string-016",
    slug: "collapse-ascii-space-runs",
    title: "Collapse ASCII Space Runs",
    difficulty: "EASY",
    tags: ["strings", "whitespace-normalization"],
    timeLimitMs: 1000,
    description:
      "Given a line containing only printable ASCII characters, remove leading and trailing space characters and replace each nonempty run of ordinary spaces with one space. Tabs are not present. Preserve every other character and its case.",
    inputFormat:
      "The first line contains n, the number of characters. The second line contains exactly n characters; it may be empty or contain spaces.",
    outputFormat: "Print the normalized line followed by a newline.",
    constraints: "0 <= n <= 200000; every character has ASCII code 32 through 126.",
    referenceSolution: String.raw`#include <iostream>
#include <string>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;cin.ignore();string s;getline(cin,s);string out;bool pending=false;for(char c:s){if(c==' '){if(!out.empty())pending=true;}else{if(pending)out+=' ';out+=c;pending=false;}}cout<<out<<'\n';}`,
    tests: [
      { input: "15\n  alpha   beta \n", expectedOutput: "alpha beta\n", visibility: "SAMPLE" },
      { input: "0\n\n", expectedOutput: "\n", visibility: "SAMPLE" },
      { input: "5\n     \n", expectedOutput: "\n", visibility: "HIDDEN" },
      { input: "5\nA  B \n", expectedOutput: "A B\n", visibility: "HIDDEN" },
      { input: "7\nx y z  \n", expectedOutput: "x y z\n", visibility: "HIDDEN" },
      { input: "3\n a \n", expectedOutput: "a\n", visibility: "HIDDEN" },
      { input: "9\nAbc  123\n", expectedOutput: "Abc 123\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "The spaces at both ends disappear, and the three internal spaces become one.",
  }),
  problem({
    externalId: "cv-string-017",
    slug: "letters-seen-exactly-once",
    title: "Letters Seen Exactly Once",
    difficulty: "EASY",
    tags: ["strings", "frequency-counting"],
    timeLimitMs: 1000,
    description:
      "A text contains ASCII letters and arbitrary punctuation. Count the letters whose case-insensitive frequency is exactly one. Ignore every nonletter, and treat uppercase and lowercase versions of a letter as the same letter.",
    inputFormat:
      "The first line contains n. The second line contains exactly n printable ASCII characters and may be empty.",
    outputFormat: "Print the number of letters with frequency one.",
    constraints: "0 <= n <= 200000; characters have ASCII codes 32 through 126.",
    referenceSolution: String.raw`#include <iostream>
#include <string>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;cin.ignore();string s;getline(cin,s);int f[26]={};for(unsigned char c:s){if(c>='A'&&c<='Z')++f[c-'A'];else if(c>='a'&&c<='z')++f[c-'a'];}int ans=0;for(int x:f)ans+=x==1;cout<<ans<<'\n';}`,
    tests: [
      { input: "8\nAaB!c?dD\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "4\nxYz!\n", expectedOutput: "3\n", visibility: "SAMPLE" },
      { input: "0\n\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "6\nABCabc\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "7\nA!b?C#d\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: "5\n--9_+\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "9\nAaBbCcX!\n", expectedOutput: "1\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "A and D each occur twice after folding case; B and C each occur once, while punctuation is ignored.",
  }),
  problem({
    externalId: "cv-string-018",
    slug: "shortest-covering-substring",
    title: "Shortest Covering Substring",
    difficulty: "MEDIUM",
    tags: ["strings", "frequency-window"],
    timeLimitMs: 2000,
    description:
      "Find a shortest contiguous substring of the source that contains every character of the pattern with at least its pattern multiplicity. Characters are case-sensitive bytes. If several shortest windows exist, choose the one with the smallest starting index. Print its length and zero-based starting index, or -1 if no window exists.",
    inputFormat:
      "The first line contains n and m. The second line contains the n-character source, and the third line contains the m-character pattern. Both strings contain no spaces.",
    outputFormat: "Print `length startIndex`, or print -1.",
    constraints: "1 <= m <= n <= 200000; source and pattern use lowercase English letters.",
    referenceSolution: String.raw`#include <iostream>
#include <string>
#include <vector>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,m;if(!(cin>>n>>m))return 0;string s,p;cin>>s>>p;vector<int> need(26),have(26);for(char c:p)need[c-'a']++;int missing=m,best=n+1,left=0,start=-1;for(int r=0;r<n;r++){int x=s[r]-'a';if(have[x]<need[x])--missing;have[x]++;while(missing==0){if(r-left+1<best){best=r-left+1;start=left;}int y=s[left++]-'a';have[y]--;if(have[y]<need[y])++missing;}}if(start<0)cout<<-1<<'\n';else cout<<best<<' '<<start<<'\n';}`,
    tests: [
      { input: "8 3\nabacbaca\nabc\n", expectedOutput: "3 1\n", visibility: "SAMPLE" },
      { input: "5 2\nabcde\naa\n", expectedOutput: "-1\n", visibility: "SAMPLE" },
      { input: "3 3\nbaa\naab\n", expectedOutput: "3 0\n", visibility: "HIDDEN" },
      { input: "6 1\nccabca\nc\n", expectedOutput: "1 0\n", visibility: "HIDDEN" },
      { input: "5 3\nababa\naab\n", expectedOutput: "3 0\n", visibility: "HIDDEN" },
      { input: "7 2\nzzxyxzz\nxy\n", expectedOutput: "2 2\n", visibility: "HIDDEN" },
      { input: "9 4\nabbcacbab\nabca\n", expectedOutput: "4 4\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "The substring `bac` at index 1 contains a, b and c; no shorter substring can contain all three.",
  }),
  problem({
    externalId: "cv-string-019",
    slug: "first-left-rotation-match",
    title: "First Left Rotation Match",
    difficulty: "MEDIUM",
    tags: ["strings", "prefix-function"],
    timeLimitMs: 2000,
    description:
      "Two strings have the same length. Find the smallest nonnegative left-rotation amount that transforms the first string into the second. A left rotation by k moves its first k characters to the end. Print -1 if no rotation matches.",
    inputFormat:
      "The first line contains n. The next two lines contain strings A and B, each of length n and containing lowercase English letters.",
    outputFormat: "Print the smallest matching rotation amount, or -1.",
    constraints: "1 <= n <= 200000.",
    referenceSolution: String.raw`#include <iostream>
#include <string>
#include <vector>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;string a,b;cin>>a>>b;vector<int> pi(n);for(int i=1,j=0;i<n;i++){while(j&&b[i]!=b[j])j=pi[j-1];if(b[i]==b[j])j++;pi[i]=j;}string t=a+a;for(int i=0,j=0;i<2*n-1;i++){while(j&&t[i]!=b[j])j=pi[j-1];if(t[i]==b[j])j++;if(j==n){int st=i-n+1;if(st<n){cout<<st<<'\n';return 0;}j=pi[j-1];}}cout<<-1<<'\n';}`,
    tests: [
      { input: "5\nabcde\ncdeab\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "4\nabab\nbaba\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "1\na\na\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "4\naaaa\naaaa\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "3\nabc\nacb\n", expectedOutput: "-1\n", visibility: "HIDDEN" },
      { input: "6\nabcabc\ncabcab\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "7\nabacaba\nabaacab\n", expectedOutput: "-1\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "Moving the first two characters `ab` to the end produces `cdeab`; a smaller shift does not match.",
  }),
  problem({
    externalId: "cv-string-020",
    slug: "single-occurrence-long-substrings",
    title: "Single-Occurrence Long Substrings",
    difficulty: "HARD",
    tags: ["strings", "suffix-array", "lcp"],
    timeLimitMs: 5000,
    description:
      "Count distinct substrings of S whose length is at least L and which occur exactly once in S. Occurrences are counted by starting position. Use a suffix array and adjacent longest-common-prefix values to avoid enumerating all substrings.",
    inputFormat: "The first line contains n and L. The second line contains a lowercase string S of length n.",
    outputFormat: "Print the count as a 64-bit integer.",
    constraints: "1 <= L <= n <= 100000; S contains lowercase English letters.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){
 ios::sync_with_stdio(false);cin.tie(nullptr);
 int n,L;if(!(cin>>n>>L))return 0;string s;cin>>s;
 vector<int> sa(n),rank(n),nextRank(n);iota(sa.begin(),sa.end(),0);
 for(int i=0;i<n;i++)rank[i]=(unsigned char)s[i];
 for(int width=1;width<n;width*=2){
  sort(sa.begin(),sa.end(),[&](int a,int b){
   if(rank[a]!=rank[b])return rank[a]<rank[b];
   int x=a+width<n?rank[a+width]:-1,y=b+width<n?rank[b+width]:-1;
   return x<y;
  });
  nextRank[sa[0]]=0;
  for(int i=1;i<n;i++){
   int a=sa[i-1],b=sa[i];
   bool different=rank[a]!=rank[b]||
    (a+width<n?rank[a+width]:-1)!=(b+width<n?rank[b+width]:-1);
   nextRank[b]=nextRank[a]+different;
  }
  rank.swap(nextRank);
  if(rank[sa.back()]==n-1)break;
 }
 for(int i=0;i<n;i++)rank[sa[i]]=i;
 vector<int> lcp(n);int h=0;
 for(int i=0;i<n;i++){
  int q=rank[i];if(q==0){h=0;continue;}
  int j=sa[q-1];while(i+h<n&&j+h<n&&s[i+h]==s[j+h])h++;
  lcp[q]=h;if(h)h--;
 }
 long long answer=0;
 for(int q=0;q<n;q++){
  int shared=max(q?lcp[q]:0,q+1<n?lcp[q+1]:0);
  int length=n-sa[q],first=max(L,shared+1);
  if(first<=length)answer+=length-first+1;
 }
 cout<<answer<<'\n';
}`,
    tests: [
      { input: "5 2\nababa\n", expectedOutput: "4\n", visibility: "SAMPLE" },
      { input: "4 1\naaaa\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "1 1\nz\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "3 1\nabc\n", expectedOutput: "6\n", visibility: "HIDDEN" },
      { input: "5 3\nababa\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: "6 2\nbanana\n", expectedOutput: "9\n", visibility: "HIDDEN" },
      { input: "7 1\nabacaba\n", expectedOutput: "16\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "The unique substrings of length at least two are `bab`, `abab`, `baba`, and `ababa`.",
  }),

  problem({
    externalId: "cv-sort-011",
    slug: "ascending-integer-order",
    title: "Ascending Integer Order",
    difficulty: "EASY",
    tags: ["sorting", "integer-sequences"],
    timeLimitMs: 1000,
    description: "Sort the given signed integers into nondecreasing order and print them without changing or discarding duplicates.",
    inputFormat: "The first line contains n. The second line contains n signed integers.",
    outputFormat: "Print the sorted integers on one line, separated by single spaces.",
    constraints: "1 <= n <= 200000; -1000000000 <= ai <= 1000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<int>a(n);for(int&x:a)cin>>x;sort(a.begin(),a.end());for(int i=0;i<n;i++)cout<<(i?" ":"")<<a[i];cout<<'\n';}`,
    tests: [
      { input: "6\n4 -2 4 0 9 -2\n", expectedOutput: "-2 -2 0 4 4 9\n", visibility: "SAMPLE" },
      { input: "1\n7\n", expectedOutput: "7\n", visibility: "SAMPLE" },
      { input: "5\n5 4 3 2 1\n", expectedOutput: "1 2 3 4 5\n", visibility: "HIDDEN" },
      { input: "4\n-1000000000 0 1000000000 -1\n", expectedOutput: "-1000000000 -1 0 1000000000\n", visibility: "HIDDEN" },
      { input: "6\n8 8 8 8 8 8\n", expectedOutput: "8 8 8 8 8 8\n", visibility: "HIDDEN" },
      { input: "7\n0 -5 2 -5 1 0 -1\n", expectedOutput: "-5 -5 -1 0 0 1 2\n", visibility: "HIDDEN" },
      { input: "5\n999999999 -999999999 11 -11 0\n", expectedOutput: "-999999999 -11 0 11 999999999\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "Sorting preserves both copies of -2 and both copies of 4.",
  }),
  problem({
    externalId: "cv-sort-012",
    slug: "ranked-score-records",
    title: "Ranked Score Records",
    difficulty: "EASY",
    tags: ["sorting", "stable-records"],
    timeLimitMs: 1000,
    description: "Each record has a score and a label. Order records by increasing score; records with equal scores must retain their original input order.",
    inputFormat: "The first line contains n. Each of the next n lines contains an integer score and a lowercase label.",
    outputFormat: "Print one `score label` pair per line in sorted order.",
    constraints: "1 <= n <= 100000; -1000000000 <= score <= 1000000000; labels contain 1 to 20 lowercase letters.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<pair<int,string>>a(n);for(auto&x:a)cin>>x.first>>x.second;stable_sort(a.begin(),a.end(),[](auto&x,auto&y){return x.first<y.first;});for(auto&x:a)cout<<x.first<<' '<<x.second<<'\n';}`,
    tests: [
      { input: "5\n7 oak\n3 elm\n7 ash\n3 fir\n5 yew\n", expectedOutput: "3 elm\n3 fir\n5 yew\n7 oak\n7 ash\n", visibility: "SAMPLE" },
      { input: "1\n0 solo\n", expectedOutput: "0 solo\n", visibility: "SAMPLE" },
      { input: "4\n9 a\n8 b\n7 c\n6 d\n", expectedOutput: "6 d\n7 c\n8 b\n9 a\n", visibility: "HIDDEN" },
      { input: "4\n2 aa\n2 bb\n2 cc\n2 dd\n", expectedOutput: "2 aa\n2 bb\n2 cc\n2 dd\n", visibility: "HIDDEN" },
      { input: "3\n1000000000 max\n-1000000000 min\n0 mid\n", expectedOutput: "-1000000000 min\n0 mid\n1000000000 max\n", visibility: "HIDDEN" },
      { input: "5\n4 one\n1 two\n4 three\n1 four\n4 five\n", expectedOutput: "1 two\n1 four\n4 one\n4 three\n4 five\n", visibility: "HIDDEN" },
      { input: "3\n-1 low\n-3 lower\n-2 middle\n", expectedOutput: "-3 lower\n-2 middle\n-1 low\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "The equal-score pairs preserve their original order: oak precedes ash, and elm precedes fir.",
  }),
  problem({
    externalId: "cv-sort-013",
    slug: "swaps-to-unique-sorted-order",
    title: "Swaps to Unique Sorted Order",
    difficulty: "MEDIUM",
    tags: ["sorting", "permutation-cycles"],
    timeLimitMs: 1500,
    description:
      "The array contains distinct integers. In one operation, swap any two positions. Find the minimum number of swaps needed to put the array in increasing order.",
    inputFormat: "The first line contains n. The second line contains n distinct integers.",
    outputFormat: "Print the minimum number of swaps.",
    constraints: "1 <= n <= 200000; -1000000000 <= ai <= 1000000000; all ai are distinct.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<pair<int,int>>v(n);for(int i=0;i<n;i++){cin>>v[i].first;v[i].second=i;}sort(v.begin(),v.end());vector<char>seen(n);long long ans=0;for(int i=0;i<n;i++)if(!seen[i]){int j=i,len=0;while(!seen[j]){seen[j]=1;j=v[j].second;len++;}if(len)ans+=len-1;}cout<<ans<<'\n';}`,
    tests: [
      { input: "5\n4 1 5 2 3\n", expectedOutput: "3\n", visibility: "SAMPLE" },
      { input: "4\n1 2 3 4\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "1\n-9\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "4\n4 3 2 1\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "6\n2 3 4 5 6 1\n", expectedOutput: "5\n", visibility: "HIDDEN" },
      { input: "5\n1000000000 -1000000000 0 7 -3\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "7\n4 1 7 3 2 6 5\n", expectedOutput: "5\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "The destination permutation has one cycle of length four and one fixed position, so three swaps suffice and are necessary.",
  }),
  problem({
    externalId: "cv-sort-014",
    slug: "inversion-total-and-order",
    title: "Inversion Total and Order",
    difficulty: "MEDIUM",
    tags: ["sorting", "merge-counting"],
    timeLimitMs: 2500,
    description:
      "An inversion is a pair of indices i < j for which ai > aj. Print the inversion count, then print the array in nondecreasing order. The count may exceed 32-bit range.",
    inputFormat: "The first line contains n. The second line contains n integers.",
    outputFormat: "Print the inversion count on the first line and the sorted values on the second line.",
    constraints: "1 <= n <= 200000; -1000000000 <= ai <= 1000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;long long ms(vector<int>&a,vector<int>&t,int l,int r){if(r-l<2)return 0;int m=(l+r)/2;long long z=ms(a,t,l,m)+ms(a,t,m,r);int i=l,j=m,k=l;while(i<m&&j<r){if(a[i]<=a[j])t[k++]=a[i++];else{t[k++]=a[j++];z+=m-i;}}while(i<m)t[k++]=a[i++];while(j<r)t[k++]=a[j++];copy(t.begin()+l,t.begin()+r,a.begin()+l);return z;}int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<int>a(n),t(n);for(int&x:a)cin>>x;cout<<ms(a,t,0,n)<<'\n';for(int i=0;i<n;i++)cout<<(i?" ":"")<<a[i];cout<<'\n';}`,
    tests: [
      { input: "5\n2 4 1 3 5\n", expectedOutput: "3\n1 2 3 4 5\n", visibility: "SAMPLE" },
      { input: "4\n4 3 2 1\n", expectedOutput: "6\n1 2 3 4\n", visibility: "SAMPLE" },
      { input: "1\n0\n", expectedOutput: "0\n0\n", visibility: "HIDDEN" },
      { input: "5\n1 1 1 1 1\n", expectedOutput: "0\n1 1 1 1 1\n", visibility: "HIDDEN" },
      { input: "6\n6 5 4 3 2 1\n", expectedOutput: "15\n1 2 3 4 5 6\n", visibility: "HIDDEN" },
      { input: "5\n-1 0 -2 2 1\n", expectedOutput: "3\n-2 -1 0 1 2\n", visibility: "HIDDEN" },
      { input: "7\n3 1 4 1 5 0 2\n", expectedOutput: "11\n0 1 1 2 3 4 5\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "The inversions are (2,1), (4,1), and (4,3), giving a total of three.",
  }),
  problem({
    externalId: "cv-sort-015",
    slug: "groups-separated-by-large-gaps",
    title: "Groups Separated by Large Gaps",
    difficulty: "MEDIUM",
    tags: ["sorting", "gap-partition"],
    timeLimitMs: 1500,
    description:
      "Sort the values, then split them wherever the difference between consecutive values is greater than D. Print the number of resulting groups and the size of the largest group.",
    inputFormat: "The first line contains n and D. The second line contains n integers.",
    outputFormat: "Print `groupCount largestGroupSize`.",
    constraints: "1 <= n <= 200000; 0 <= D <= 2000000000; -1000000000 <= ai <= 1000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long d;if(!(cin>>n>>d))return 0;vector<long long>a(n);for(auto&x:a)cin>>x;sort(a.begin(),a.end());int groups=1,cur=1,best=1;for(int i=1;i<n;i++){if(a[i]-a[i-1]>d){groups++;cur=1;}else cur++;best=max(best,cur);}cout<<groups<<' '<<best<<'\n';}`,
    tests: [
      { input: "7 2\n1 2 4 10 11 12 20\n", expectedOutput: "3 3\n", visibility: "SAMPLE" },
      { input: "4 0\n5 5 6 6\n", expectedOutput: "2 2\n", visibility: "SAMPLE" },
      { input: "1 2000000000\n-1000000000\n", expectedOutput: "1 1\n", visibility: "HIDDEN" },
      { input: "5 10\n1 2 3 4 5\n", expectedOutput: "1 5\n", visibility: "HIDDEN" },
      { input: "4 0\n-1000000000 1000000000 0 -1\n", expectedOutput: "4 1\n", visibility: "HIDDEN" },
      { input: "6 3\n8 2 5 11 14 15\n", expectedOutput: "1 6\n", visibility: "HIDDEN" },
      { input: "5 1\n0 1 3 4 6\n", expectedOutput: "3 2\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "The sorted groups are [1,2,4], [10,11,12], and [20].",
  }),
  problem({
    externalId: "cv-sort-016",
    slug: "maximum-compatible-appointments",
    title: "Maximum Compatible Appointments",
    difficulty: "MEDIUM",
    tags: ["sorting", "interval-selection"],
    timeLimitMs: 2000,
    description:
      "Choose the largest possible set of appointments that do not overlap. Each interval is closed, so an appointment may start only strictly after the previous selected appointment ends. Among choices with the same end time, process smaller start times first, then smaller input IDs. Print the selected count and their input IDs in selection order.",
    inputFormat: "The first line contains n. Each of the next n lines contains start and end, with start <= end.",
    outputFormat: "Print the count, then a line of 1-based selected appointment IDs (blank if none).",
    constraints: "0 <= n <= 200000; -1000000000 <= start <= end <= 1000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;struct I{long long s,e;int id;};int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<I>a(n);for(int i=0;i<n;i++){cin>>a[i].s>>a[i].e;a[i].id=i+1;}sort(a.begin(),a.end(),[](I x,I y){if(x.e!=y.e)return x.e<y.e;if(x.s!=y.s)return x.s<y.s;return x.id<y.id;});vector<int>ans;long long last=LLONG_MIN;for(auto x:a)if(x.s>last){ans.push_back(x.id);last=x.e;}cout<<ans.size()<<'\n';for(int i=0;i<(int)ans.size();i++)cout<<(i?" ":"")<<ans[i];cout<<'\n';}`,
    tests: [
      { input: "5\n1 3\n2 4\n4 5\n6 7\n5 6\n", expectedOutput: "3\n1 3 4\n", visibility: "SAMPLE" },
      { input: "0\n", expectedOutput: "0\n\n", visibility: "SAMPLE" },
      { input: "1\n-5 -5\n", expectedOutput: "1\n1\n", visibility: "HIDDEN" },
      { input: "4\n1 10\n2 3\n4 5\n6 7\n", expectedOutput: "3\n2 3 4\n", visibility: "HIDDEN" },
      { input: "4\n0 1\n1 2\n2 3\n3 4\n", expectedOutput: "2\n1 3\n", visibility: "HIDDEN" },
      { input: "5\n5 5\n1 1\n3 4\n2 2\n6 8\n", expectedOutput: "5\n2 4 3 1 5\n", visibility: "HIDDEN" },
      { input: "3\n-1000000000 -999999999\n-999999998 -999999997\n1000000000 1000000000\n", expectedOutput: "3\n1 2 3\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "Appointment 1 ends at 3; appointment 3 starts at 4 and appointment 4 starts at 6, so these three are compatible.",
  }),
  problem({
    externalId: "cv-sort-017",
    slug: "minimum-range-cost-partition",
    title: "Minimum Range-Cost Partition",
    difficulty: "HARD",
    tags: ["sorting", "partition-dynamic-programming"],
    timeLimitMs: 4000,
    description:
      "Sort the values and divide the sorted sequence into exactly k nonempty consecutive groups. A group's cost is its largest value minus its smallest value. Find the minimum total group cost. Values in different groups need not be distinct.",
    inputFormat: "The first line contains n and k. The second line contains n integers.",
    outputFormat: "Print the minimum total cost.",
    constraints: "1 <= k <= min(n,30); 1 <= n <= 200000; -1000000000 <= ai <= 1000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,k;if(!(cin>>n>>k))return 0;vector<long long>a(n);for(auto&x:a)cin>>x;sort(a.begin(),a.end());const long long INF=(1LL<<62);vector<long long>prev(n+1,INF),cur(n+1,INF);prev[0]=0;for(int g=1;g<=k;g++){fill(cur.begin(),cur.end(),INF);long long best=INF;for(int i=g;i<=n;i++){int j=i-1;if(prev[j]<INF)best=min(best,prev[j]-a[j]);if(best<INF)cur[i]=a[i-1]+best; }prev.swap(cur);}cout<<prev[n]<<'\n';}`,
    tests: [
      { input: "5 2\n1 3 4 10 11\n", expectedOutput: "4\n", visibility: "SAMPLE" },
      { input: "4 4\n8 1 5 2\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "1 1\n-7\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "5 1\n-3 8 2 0 4\n", expectedOutput: "11\n", visibility: "HIDDEN" },
      { input: "6 3\n1 2 3 100 101 102\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "5 3\n-1000000000 0 1 2 1000000000\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "7 2\n0 1 2 3 100 101 102\n", expectedOutput: "5\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "After sorting, split as [1,3,4] and [10,11], whose costs are 3 and 1; the total is 4.",
  }),
  problem({
    externalId: "cv-sort-018",
    slug: "bounded-sum-triples",
    title: "Triples Inside a Sum Band",
    difficulty: "HARD",
    tags: ["sorting", "two-pointer-counting"],
    timeLimitMs: 5000,
    description:
      "Count index triples i < j < k for which L <= ai + aj + ak <= R. Different indices form different triples even when values are equal. The answer can be large.",
    inputFormat: "The first line contains n, L, and R. The second line contains n signed integers.",
    outputFormat: "Print the number of qualifying triples.",
    constraints: "3 <= n <= 5000; -1000000000 <= ai <= 1000000000; -3000000000 <= L <= R <= 3000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;long long countLE(vector<long long>&a,long long x){int n=a.size();long long ans=0;for(int i=0;i<n-2;i++){int l=i+1,r=n-1;while(l<r){if(a[i]+a[l]+a[r]<=x){ans+=r-l;l++;}else r--;}}return ans;}int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long L,R;if(!(cin>>n>>L>>R))return 0;vector<long long>a(n);for(auto&x:a)cin>>x;sort(a.begin(),a.end());cout<<countLE(a,R)-countLE(a,L-1)<<'\n';}`,
    tests: [
      { input: "5 8 10\n1 2 4 5 6\n", expectedOutput: "3\n", visibility: "SAMPLE" },
      { input: "3 0 0\n-1 0 1\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "3 3 3\n1 1 1\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "4 100 200\n-5 0 2 3\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "6 0 0\n-3 -2 -1 1 2 3\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "5 -3000000000 -2999999998\n-1000000000 -1000000000 -1000000000 0 1000000000\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "7 6 9\n1 1 2 2 3 3 4\n", expectedOutput: "28\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "The qualifying triples have sums 8, 9, and 10; each is counted once by its indices.",
  }),

  problem({
    externalId: "cv-binary-011",
    slug: "first-index-at-least-target",
    title: "First Index at Least the Target",
    difficulty: "EASY",
    tags: ["binary-search", "lower-bound"],
    timeLimitMs: 1000,
    description: "Given a nondecreasing array, find the first zero-based index whose value is at least x. Print -1 if every value is smaller.",
    inputFormat: "The first line contains n and x. The second line contains n nondecreasing integers.",
    outputFormat: "Print the first matching index, or -1.",
    constraints: "1 <= n <= 200000; -1000000000 <= ai, x <= 1000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long x;if(!(cin>>n>>x))return 0;vector<long long>a(n);for(auto&v:a)cin>>v;auto it=lower_bound(a.begin(),a.end(),x);cout<<(it==a.end()?-1:it-a.begin())<<'\n';}`,
    tests: [
      { input: "6 5\n1 3 5 5 8 9\n", expectedOutput: "2\n", visibility: "SAMPLE" },
      { input: "4 10\n-2 0 3 7\n", expectedOutput: "-1\n", visibility: "SAMPLE" },
      { input: "1 0\n0\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "5 -1000000000\n-1000000000 -4 0 5 9\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "5 1000000000\n-9 0 4 8 1000000000\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: "6 4\n1 4 4 4 4 9\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "3 3\n-5 -1 2\n", expectedOutput: "-1\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "The first value at least 5 is at index 2.",
  }),
  problem({
    externalId: "cv-binary-012",
    slug: "count-values-in-closed-range",
    title: "Count Values in a Closed Range",
    difficulty: "EASY",
    tags: ["binary-search", "range-counting"],
    timeLimitMs: 1000,
    description: "For each query [lo, hi], count how many array entries lie in that closed interval. The array is nondecreasing; queries are independent.",
    inputFormat: "The first line contains n and q. The second line contains n sorted integers. Each of the next q lines contains lo and hi.",
    outputFormat: "Print one count per query.",
    constraints: "1 <= n,q <= 200000; -1000000000 <= ai, lo, hi <= 1000000000; lo <= hi.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,q;if(!(cin>>n>>q))return 0;vector<long long>a(n);for(auto&x:a)cin>>x;while(q--){long long l,r;cin>>l>>r;cout<<upper_bound(a.begin(),a.end(),r)-lower_bound(a.begin(),a.end(),l)<<'\n';}}`,
    tests: [
      { input: "6 3\n1 2 2 4 7 9\n2 7\n3 3\n0 10\n", expectedOutput: "4\n0\n6\n", visibility: "SAMPLE" },
      { input: "3 2\n-5 0 8\n-5 -5\n1 7\n", expectedOutput: "1\n0\n", visibility: "SAMPLE" },
      { input: "1 1\n0\n0 0\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "5 2\n-1000000000 -3 0 4 1000000000\n-1000000000 1000000000\n5 999999999\n", expectedOutput: "5\n0\n", visibility: "HIDDEN" },
      { input: "5 1\n2 2 2 2 2\n2 2\n", expectedOutput: "5\n", visibility: "HIDDEN" },
      { input: "4 2\n-4 -1 1 4\n-3 3\n-10 -5\n", expectedOutput: "2\n0\n", visibility: "HIDDEN" },
      { input: "6 3\n0 1 2 3 4 5\n1 4\n4 5\n6 9\n", expectedOutput: "4\n2\n0\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "The interval [2,7] contains 2, 2, 4 and 7; the singleton interval [3,3] contains none.",
  }),
  problem({
    externalId: "cv-binary-013",
    slug: "integer-cube-root",
    title: "Integer Cube Root",
    difficulty: "MEDIUM",
    tags: ["binary-search", "integer-arithmetic"],
    timeLimitMs: 1000,
    description:
      "For a nonnegative integer x, print the greatest nonnegative integer r such that r cubed is at most x. The input may be too large for a signed 64-bit cube, so avoid multiplying unchecked candidates.",
    inputFormat: "One line contains a nonnegative integer x.",
    outputFormat: "Print floor(cuberoot(x)).",
    constraints: "0 <= x <= 1000000000000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);long long x;if(!(cin>>x))return 0;long long l=0,r=1000001;while(l+1<r){long long m=(l+r)/2;if(m<=x/m/m)l=m;else r=m;}cout<<l<<'\n';}`,
    tests: [
      { input: "30\n", expectedOutput: "3\n", visibility: "SAMPLE" },
      { input: "64\n", expectedOutput: "4\n", visibility: "SAMPLE" },
      { input: "0\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "1\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "999\n", expectedOutput: "9\n", visibility: "HIDDEN" },
      { input: "1000000000000000000\n", expectedOutput: "1000000\n", visibility: "HIDDEN" },
      { input: "999999999999999999\n", expectedOutput: "999999\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "3 cubed is 27, while 4 cubed is 64, which exceeds 30.",
  }),
  problem({
    externalId: "cv-binary-014",
    slug: "minimum-daily-capacity",
    title: "Minimum Daily Capacity",
    difficulty: "MEDIUM",
    tags: ["binary-search", "greedy-feasibility"],
    timeLimitMs: 2000,
    description:
      "Items must be processed in the given order, with at most one consecutive batch per day. Find the smallest integer daily capacity that finishes all items within at most d days. An item's weight cannot be split.",
    inputFormat: "The first line contains n and d. The second line contains n positive item weights.",
    outputFormat: "Print the minimum feasible capacity.",
    constraints: "1 <= n <= 200000; 1 <= d <= n; 1 <= wi <= 1000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,d;if(!(cin>>n>>d))return 0;vector<long long>w(n);long long lo=0,hi=0;for(auto&x:w){cin>>x;lo=max(lo,x);hi+=x;}auto ok=[&](long long cap){int days=1;long long cur=0;for(long long x:w){if(cur+x>cap){days++;cur=0;}cur+=x;}return days<=d;};while(lo<hi){long long m=lo+(hi-lo)/2;if(ok(m))hi=m;else lo=m+1;}cout<<lo<<'\n';}`,
    tests: [
      { input: "5 3\n3 2 2 4 1\n", expectedOutput: "5\n", visibility: "SAMPLE" },
      { input: "4 4\n7 2 5 10\n", expectedOutput: "10\n", visibility: "SAMPLE" },
      { input: "1 1\n1000000000\n", expectedOutput: "1000000000\n", visibility: "HIDDEN" },
      { input: "5 1\n1 2 3 4 5\n", expectedOutput: "15\n", visibility: "HIDDEN" },
      { input: "5 5\n1 2 3 4 5\n", expectedOutput: "5\n", visibility: "HIDDEN" },
      { input: "6 2\n8 1 7 2 6 3\n", expectedOutput: "16\n", visibility: "HIDDEN" },
      { input: "7 3\n4 4 4 4 4 4 4\n", expectedOutput: "12\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "Capacity 5 packs [3,2], [2], and [4,1] into three days; capacity 4 would require four days.",
  }),
  problem({
    externalId: "cv-binary-015",
    slug: "minimum-initial-energy-for-route",
    title: "Smallest Shared Output Threshold",
    difficulty: "MEDIUM",
    tags: ["binary-search", "prefix-feasibility"],
    timeLimitMs: 2000,
    description:
      "A production line has n machines, where machine i can produce ai units. For a chosen shared threshold T, each machine contributes min(ai,T) units. Find the smallest nonnegative integer T for which total production is at least quota Q.",
    inputFormat: "The first line contains n and Q. The second line contains n positive machine capacities.",
    outputFormat: "Print the smallest threshold T.",
    constraints: "1 <= n <= 200000; 1 <= Q <= sum(ai); 1 <= ai <= 1000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long q;if(!(cin>>n>>q))return 0;vector<long long>a(n);long long hi=0;for(auto&x:a){cin>>x;hi=max(hi,x);}long long lo=0;while(lo<hi){long long m=lo+(hi-lo)/2,total=0;for(long long x:a){total+=min(x,m);if(total>=q)break;}if(total>=q)hi=m;else lo=m+1;}cout<<lo<<'\n';}`,
    tests: [
      { input: "4 11\n8 5 3 10\n", expectedOutput: "3\n", visibility: "SAMPLE" },
      { input: "3 3\n4 9 2\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "1 1\n1000000000\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "3 9\n1 2 3\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "5 5\n7 8 9 10 11\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "4 10\n2 4 6 8\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "6 3000000000\n1000000000 1000000000 1000000000 1 2 3\n", expectedOutput: "999999998\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "At threshold 3 the machines contribute 3+3+3+3=12 units, meeting the quota; at threshold 2 they contribute only 8.",
  }),
  problem({
    externalId: "cv-binary-016",
    slug: "first-time-periodic-target",
    title: "First Time Periodic Target Is Reached",
    difficulty: "MEDIUM",
    tags: ["binary-search", "periodic-events"],
    timeLimitMs: 2500,
    description:
      "There are n independent counters. Counter i adds one at times si, si+pi, si+2pi, ... . Find the smallest integer time T at which the total number of additions at times from 0 through T is at least K. If K is zero, the answer is zero.",
    inputFormat: "The first line contains n and K. Each of the next n lines contains start time si and positive period pi.",
    outputFormat: "Print the earliest qualifying time.",
    constraints: "1 <= n <= 200000; 0 <= K <= 1000000000000; 0 <= si <= 1000000000000; 1 <= pi <= 1000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long K;if(!(cin>>n>>K))return 0;vector<long long>s(n),p(n);for(int i=0;i<n;i++)cin>>s[i]>>p[i];if(K==0){cout<<0<<'\n';return 0;}auto enough=[&](long long t){long long c=0;for(int i=0;i<n;i++)if(t>=s[i]){c+=(t-s[i])/p[i]+1;if(c>=K)return true;}return false;};long long l=-1,r=1;while(!enough(r)){l=r;if(r>4000000000000000000LL/2){r=4000000000000000000LL;break;}r*=2;}while(l+1<r){long long m=l+(r-l)/2;if(enough(m))r=m;else l=m;}cout<<r<<'\n';}`,
    tests: [
      { input: "2 5\n0 3\n1 2\n", expectedOutput: "5\n", visibility: "SAMPLE" },
      { input: "1 0\n10 5\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "1 1\n0 1000000000000\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "1 4\n5 3\n", expectedOutput: "14\n", visibility: "HIDDEN" },
      { input: "3 6\n0 2\n0 3\n1 4\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: "2 3\n10 100\n20 100\n", expectedOutput: "110\n", visibility: "HIDDEN" },
      { input: "2 1000000000000\n0 1000000\n0 1000000\n", expectedOutput: "499999999999000000\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "By time 4 the counters have produced four additions total; the fifth arrives from the second counter at time 5.",
  }),
  problem({
    externalId: "cv-binary-017",
    slug: "minimum-shared-batch-size",
    title: "Minimum Shared Batch Size",
    difficulty: "HARD",
    tags: ["binary-search", "ceiling-sums"],
    timeLimitMs: 3000,
    description:
      "There are n independent jobs with sizes ai. Choosing a common positive batch size x costs ceil(ai/x) batches for job i. Find the smallest x for which the total number of batches is at most B. All jobs must be processed, and B is at least n.",
    inputFormat: "The first line contains n and B. The second line contains n positive job sizes.",
    outputFormat: "Print the minimum valid batch size.",
    constraints: "1 <= n <= 200000; n <= B <= 1000000000000000000; 1 <= ai <= 1000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long B;if(!(cin>>n>>B))return 0;vector<long long>a(n);long long hi=0;for(auto&x:a){cin>>x;hi=max(hi,x);}long long lo=1;auto ok=[&](long long x){long long c=0;for(long long v:a){c+=(v+x-1)/x;if(c>B)return false;}return true;};while(lo<hi){long long m=(lo+hi)/2;if(ok(m))hi=m;else lo=m+1;}cout<<lo<<'\n';}`,
    tests: [
      { input: "4 7\n8 5 3 10\n", expectedOutput: "5\n", visibility: "SAMPLE" },
      { input: "3 3\n4 9 2\n", expectedOutput: "9\n", visibility: "SAMPLE" },
      { input: "1 1\n1\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "3 100\n1000000000 1 1\n", expectedOutput: "10204082\n", visibility: "HIDDEN" },
      { input: "4 4\n7 7 7 7\n", expectedOutput: "7\n", visibility: "HIDDEN" },
      { input: "5 8\n16 9 7 3 2\n", expectedOutput: "7\n", visibility: "HIDDEN" },
      { input: "6 12\n1000000000 999999999 500000000 4 3 2\n", expectedOutput: "333333333\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "At size 5 the jobs require 2+1+1+2=6 batches, while size 4 requires 2+2+1+3=8, so 5 is the smallest valid size.",
  }),
  problem({
    externalId: "cv-binary-018",
    slug: "earliest-balanced-load-time",
    title: "Earliest Balanced Load Time",
    difficulty: "HARD",
    tags: ["binary-search", "time-dependent-capacity"],
    timeLimitMs: 3500,
    description:
      "Each of n stations can serve one unit at times ri, ri+pi, ri+2pi, ... . A served unit is usable only if its service time is no later than T. Find the earliest T when at least K units are available, subject to a per-station cap ci: no station contributes more than ci units. A station with ri > T contributes zero.",
    inputFormat: "The first line contains n and K. Each of the next n lines contains ri, pi, and ci.",
    outputFormat: "Print the earliest integer time T.",
    constraints: "1 <= n <= 200000; 1 <= K <= 1000000000000; 0 <= ri <= 1000000000000; 1 <= pi <= 1000000; 1 <= ci <= 1000000000000; sum(ci) >= K.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long K;if(!(cin>>n>>K))return 0;vector<long long>r(n),p(n),c(n);for(int i=0;i<n;i++)cin>>r[i]>>p[i]>>c[i];auto enough=[&](long long t){long long total=0;for(int i=0;i<n;i++)if(t>=r[i]){total+=min(c[i],(t-r[i])/p[i]+1);if(total>=K)return true;}return false;};long long lo=-1,hi=1;while(!enough(hi)){lo=hi;hi*=2;}while(lo+1<hi){long long m=lo+(hi-lo)/2;if(enough(m))hi=m;else lo=m;}cout<<hi<<'\n';}`,
    tests: [
      { input: "3 5\n0 3 3\n1 2 3\n4 1 1\n", expectedOutput: "4\n", visibility: "SAMPLE" },
      { input: "1 1\n9 7 2\n", expectedOutput: "9\n", visibility: "SAMPLE" },
      { input: "2 2\n0 1000000000000 1\n5 1 1\n", expectedOutput: "5\n", visibility: "HIDDEN" },
      { input: "2 5\n0 2 2\n1 2 3\n", expectedOutput: "5\n", visibility: "HIDDEN" },
      { input: "3 4\n0 1 1\n10 1 2\n20 5 4\n", expectedOutput: "20\n", visibility: "HIDDEN" },
      { input: "2 3\n0 4 3\n0 6 3\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: "1 1000000000\n1000000000000 1000000 1000000000\n", expectedOutput: "1000999999000000\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "By time 4, station one has served twice, station two has served twice, and station three once, reaching five units.",
  }),

  problem({
    externalId: "cv-two-pointers-011",
    slug: "compact-sorted-neighbor-repeats",
    title: "Compact Sorted Neighbor Repeats",
    difficulty: "EASY",
    tags: ["two-pointers", "in-place-compaction"],
    timeLimitMs: 1000,
    description: "The input is sorted in nondecreasing order. Keep one copy of each distinct value, preserving order, and print the compacted length and values.",
    inputFormat: "The first line contains n. The second line contains n nondecreasing integers.",
    outputFormat: "Print the distinct count, then the distinct values on the next line.",
    constraints: "1 <= n <= 200000; -1000000000 <= ai <= 1000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<long long>a(n),b;for(auto&x:a)cin>>x;for(auto x:a)if(b.empty()||b.back()!=x)b.push_back(x);cout<<b.size()<<'\n';for(int i=0;i<(int)b.size();i++)cout<<(i?" ":"")<<b[i];cout<<'\n';}`,
    tests: [
      { input: "8\n1 1 2 2 2 4 7 7\n", expectedOutput: "4\n1 2 4 7\n", visibility: "SAMPLE" },
      { input: "1\n-3\n", expectedOutput: "1\n-3\n", visibility: "SAMPLE" },
      { input: "5\n0 0 0 0 0\n", expectedOutput: "1\n0\n", visibility: "HIDDEN" },
      { input: "4\n-4 -1 2 9\n", expectedOutput: "4\n-4 -1 2 9\n", visibility: "HIDDEN" },
      { input: "6\n-1000000000 -1000000000 0 0 1000000000 1000000000\n", expectedOutput: "3\n-1000000000 0 1000000000\n", visibility: "HIDDEN" },
      { input: "7\n-5 -5 -2 -2 -2 1 1\n", expectedOutput: "3\n-5 -2 1\n", visibility: "HIDDEN" },
      { input: "3\n2 2 3\n", expectedOutput: "2\n2 3\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "Each run contributes its first value, leaving 1, 2, 4 and 7.",
  }),
  problem({
    externalId: "cv-two-pointers-012",
    slug: "longest-budget-bounded-window",
    title: "Longest Budget-Bounded Window",
    difficulty: "MEDIUM",
    tags: ["two-pointers", "positive-window-sum"],
    timeLimitMs: 1500,
    description:
      "All costs are positive. Find the longest contiguous window whose sum is at most budget. If several windows have the same maximum length, choose the one with the smallest starting index. Print its length and 1-based inclusive endpoints; print `0 0 0` if no nonempty window qualifies.",
    inputFormat: "The first line contains n and budget. The second line contains n positive costs.",
    outputFormat: "Print `length left right`.",
    constraints: "1 <= n <= 200000; 0 <= budget <= 1000000000000000000; 1 <= cost <= 1000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long b;if(!(cin>>n>>b))return 0;vector<long long>a(n);for(auto&x:a)cin>>x;long long sum=0;int l=0,best=0,bl=0,br=0;for(int r=0;r<n;r++){sum+=a[r];while(l<=r&&sum>b)sum-=a[l++];int len=r-l+1;if(len>best){best=len;bl=l+1;br=r+1;}}cout<<best<<' '<<bl<<' '<<br<<'\n';}`,
    tests: [
      { input: "7 7\n2 1 3 2 1 1 4\n", expectedOutput: "4 2 5\n", visibility: "SAMPLE" },
      { input: "3 2\n5 6 7\n", expectedOutput: "0 0 0\n", visibility: "SAMPLE" },
      { input: "1 1\n1\n", expectedOutput: "1 1 1\n", visibility: "HIDDEN" },
      { input: "5 1000000000000000000\n1000000000 1000000000 1000000000 1000000000 1000000000\n", expectedOutput: "5 1 5\n", visibility: "HIDDEN" },
      { input: "6 5\n2 2 2 2 2 2\n", expectedOutput: "2 1 2\n", visibility: "HIDDEN" },
      { input: "5 10\n1 2 3 4 5\n", expectedOutput: "4 1 4\n", visibility: "HIDDEN" },
      { input: "6 9\n4 1 2 3 1 5\n", expectedOutput: "4 2 5\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "Positions 2 through 5 sum to 1+3+2+1=7; this is the earliest of the longest affordable windows.",
  }),
  problem({
    externalId: "cv-two-pointers-013",
    slug: "shortest-window-reaching-weight",
    title: "Shortest Window Reaching a Weight",
    difficulty: "MEDIUM",
    tags: ["sliding-window", "minimum-positive-sum"],
    timeLimitMs: 1500,
    description:
      "All weights are positive. Find a shortest contiguous window whose sum is at least target. If several shortest windows exist, choose the one with the smallest starting index. Print its length and 1-based inclusive endpoints, or print `0 0 0` if none exists.",
    inputFormat: "The first line contains n and target. The second line contains n positive weights.",
    outputFormat: "Print `length left right`.",
    constraints: "1 <= n <= 200000; 1 <= target <= 1000000000000000000; 1 <= weight <= 1000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long t;if(!(cin>>n>>t))return 0;vector<long long>a(n);for(auto&x:a)cin>>x;long long sum=0;int l=0,best=n+1,bl=0,br=0;for(int r=0;r<n;r++){sum+=a[r];while(sum>=t){if(r-l+1<best){best=r-l+1;bl=l+1;br=r+1;}sum-=a[l++];}}if(best==n+1)cout<<"0 0 0\n";else cout<<best<<' '<<bl<<' '<<br<<'\n';}`,
    tests: [
      { input: "6 8\n2 3 1 2 4 3\n", expectedOutput: "3 4 6\n", visibility: "SAMPLE" },
      { input: "4 20\n1 2 3 4\n", expectedOutput: "0 0 0\n", visibility: "SAMPLE" },
      { input: "1 1\n1\n", expectedOutput: "1 1 1\n", visibility: "HIDDEN" },
      { input: "5 1000000000\n250000000 250000000 250000000 250000000 1\n", expectedOutput: "4 1 4\n", visibility: "HIDDEN" },
      { input: "6 6\n3 3 3 3 3 3\n", expectedOutput: "2 1 2\n", visibility: "HIDDEN" },
      { input: "5 9\n1 2 3 4 5\n", expectedOutput: "2 4 5\n", visibility: "HIDDEN" },
      { input: "7 15\n5 1 2 7 2 4 6\n", expectedOutput: "4 1 4\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "Positions 4 through 6 contain 2, 4 and 3, summing to 9; no length-two window reaches 8.",
  }),
  problem({
    externalId: "cv-two-pointers-014",
    slug: "count-stable-range-windows",
    title: "Count Stable-Range Windows",
    difficulty: "HARD",
    tags: ["sliding-window", "monotonic-deques"],
    timeLimitMs: 3000,
    description:
      "A nonempty contiguous window is stable when its maximum value minus its minimum value is at most D. Count all stable windows. The values may be negative and are not sorted.",
    inputFormat: "The first line contains n and D. The second line contains n signed integers.",
    outputFormat: "Print the total number of stable windows.",
    constraints: "1 <= n <= 200000; 0 <= D <= 2000000000; -1000000000 <= ai <= 1000000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long d;if(!(cin>>n>>d))return 0;vector<long long>a(n);for(auto&x:a)cin>>x;deque<int>mn,mx;long long ans=0;int l=0;for(int r=0;r<n;r++){while(!mn.empty()&&a[mn.back()]>a[r])mn.pop_back();mn.push_back(r);while(!mx.empty()&&a[mx.back()]<a[r])mx.pop_back();mx.push_back(r);while(a[mx.front()]-a[mn.front()]>d){if(mn.front()==l)mn.pop_front();if(mx.front()==l)mx.pop_front();l++;}ans+=r-l+1;}cout<<ans<<'\n';}`,
    tests: [
      { input: "5 2\n1 3 2 5 4\n", expectedOutput: "9\n", visibility: "SAMPLE" },
      { input: "4 0\n7 7 7 7\n", expectedOutput: "10\n", visibility: "SAMPLE" },
      { input: "1 0\n-1000000000\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "5 0\n1 2 1 2 1\n", expectedOutput: "5\n", visibility: "HIDDEN" },
      { input: "5 2000000000\n-1000000000 1000000000 0 -1 5\n", expectedOutput: "15\n", visibility: "HIDDEN" },
      { input: "6 1\n0 1 2 1 0 0\n", expectedOutput: "13\n", visibility: "HIDDEN" },
      { input: "7 3\n8 5 6 10 9 7 7\n", expectedOutput: "16\n", visibility: "HIDDEN" },
    ],
    sampleExplanation: "There are 15 total windows; six have a max-minus-min greater than 2, leaving nine stable windows.",
  }),
];
