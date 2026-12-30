import {
  authoredProblem,
  type CodeVectorAuthoredProblem,
} from "./codevector-problem-authoring";

export const expandedProblemsA: CodeVectorAuthoredProblem[] = [
  authoredProblem({
    externalId: "cv-impl-011",
    slug: "signed-digit-position-balance",
    title: "Signed Digit Position Balance",
    difficulty: "EASY",
    tags: ["implementation", "digits", "arithmetic"],
    timeLimitMs: 1000,
    statement:
      "Given a nonnegative integer D, find its signed digit-position balance. Number digit positions from the right starting at zero. Add the digits in even-numbered positions and subtract the digits in odd-numbered positions. A one-digit number has only position zero. Leading zeroes are not part of the input. For 58342, the balance is (2 + 3 + 5) - (4 + 8) = -2.\n\nSample Input\n58342\n\nSample Output\n-2\n\nThe digits 2, 3, and 5 occupy even positions, while 4 and 8 occupy odd positions. For the second example, 907 has balance 7 - 0 + 9 = 16.\n\nSample Input\n907\n\nSample Output\n16",
    inputFormat: "A single nonnegative decimal integer D, with no leading zeroes except for D=0.",
    outputFormat: "Print the signed digit-position balance as an integer.",
    constraints: "0 <= D <= 10^18.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);string s;if(!(cin>>s))return 0;long long ans=0;for(int i=0;i<(int)s.size();++i){int d=s[s.size()-1-i]-'0';ans+=(i%2==0?d:-d);}cout<<ans<<"\n";}`,
    tests: [
      { input: "58342\n", expectedOutput: "-2\n", visibility: "SAMPLE" },
      { input: "907\n", expectedOutput: "16\n", visibility: "SAMPLE" },
      { input: "0\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "9\n", expectedOutput: "9\n", visibility: "HIDDEN" },
      { input: "100\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "999999999999999999\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "1000000000000000000\n", expectedOutput: "1\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-impl-012",
    slug: "circular-dial-walk-cost",
    title: "Circular Dial Walk Cost",
    difficulty: "EASY",
    tags: ["implementation", "strings", "circular-arrays"],
    timeLimitMs: 1000,
    statement:
      "A dial has the lowercase letters a through z arranged in a circle. The pointer starts at a. Given a nonempty string S, move the pointer to each character of S in order. The cost of a move is the smaller number of steps clockwise or counterclockwise, and the pointer stays at its last character between moves. Print the total cost. For S=azby, the moves cost 0, 1, 2, and 3, for a total of 6. For S=m, the pointer moves 12 places from a.\n\nSample Input\nazby\n\nSample Output\n6\n\nSample Input\nm\n\nSample Output\n12",
    inputFormat: "One nonempty string S containing only lowercase English letters.",
    outputFormat: "Print the total dial movement cost.",
    constraints: "1 <= |S| <= 200000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);string s;if(!(cin>>s))return 0;int p=0;long long ans=0;for(char c:s){int q=c-'a',d=abs(q-p);ans+=min(d,26-d);p=q;}cout<<ans<<"\n";}`,
    tests: [
      { input: "azby\n", expectedOutput: "6\n", visibility: "SAMPLE" },
      { input: "m", expectedOutput: "12\n", visibility: "SAMPLE" },
      { input: "a\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "z\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "zzzz\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "abcdefghijklmnopqrstuvwxyz\n", expectedOutput: "25\n", visibility: "HIDDEN" },
      { input: "azazazazaz\n", expectedOutput: "9\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-impl-013",
    slug: "standard-note-breakdown",
    title: "Standard Note Breakdown",
    difficulty: "EASY",
    tags: ["implementation", "greedy", "arithmetic"],
    timeLimitMs: 1000,
    statement:
      "A cashier must represent an amount using the fewest notes and coins from denominations 100, 50, 20, 10, 5, 2, and 1. These denominations form a system where taking as many as possible of each denomination in descending order is optimal. Print seven counts in that order. For amount 289, the breakdown is two 100s, one 50, one 20, one 10, one 5, two 2s, and no 1s. For amount 99, the breakdown is one 50, two 20s, one 5, and two 2s.\n\nSample Input\n289\n\nSample Output\n2 1 1 1 1 2 0\n\nSample Input\n99\n\nSample Output\n0 1 2 0 1 2 0",
    inputFormat: "One integer amount A.",
    outputFormat: "Print seven space-separated counts for denominations 100, 50, 20, 10, 5, 2, 1.",
    constraints: "0 <= A <= 10^9.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);long long a;if(!(cin>>a))return 0;int d[]={100,50,20,10,5,2,1};for(int i=0;i<7;++i){if(i)cout<<' ';cout<<a/d[i];a%=d[i];}cout<<"\n";}`,
    tests: [
      { input: "289\n", expectedOutput: "2 1 1 1 1 2 0\n", visibility: "SAMPLE" },
      { input: "99\n", expectedOutput: "0 1 2 0 1 2 0\n", visibility: "SAMPLE" },
      { input: "0\n", expectedOutput: "0 0 0 0 0 0 0\n", visibility: "HIDDEN" },
      { input: "1\n", expectedOutput: "0 0 0 0 0 0 1\n", visibility: "HIDDEN" },
      { input: "2\n", expectedOutput: "0 0 0 0 0 1 0\n", visibility: "HIDDEN" },
      { input: "1000000000\n", expectedOutput: "10000000 0 0 0 0 0 0\n", visibility: "HIDDEN" },
      { input: "123456789\n", expectedOutput: "1234567 1 1 1 1 2 0\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-impl-014",
    slug: "reduced-gear-ratio",
    title: "Reduced Gear Ratio",
    difficulty: "EASY",
    tags: ["implementation", "gcd", "number-theory"],
    timeLimitMs: 1000,
    statement:
      "Two gears have positive tooth counts A and B. Their ratio A:B is to be printed in lowest terms, preserving the order of the gears. Divide both values by their greatest common divisor. For example, 84:126 reduces to 2:3, so print 2 3. Likewise, 25:10 reduces to 5:2.\n\nSample Input\n84 126\n\nSample Output\n2 3\n\nSample Input\n25 10\n\nSample Output\n5 2",
    inputFormat: "Two positive integers A and B.",
    outputFormat: "Print the reduced first and second tooth counts separated by one space.",
    constraints: "1 <= A, B <= 10^18.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
long long gcdll(long long a,long long b){while(b){long long t=a%b;a=b;b=t;}return a;}
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);long long a,b;if(!(cin>>a>>b))return 0;long long g=gcdll(a,b);cout<<a/g<<' '<<b/g<<"\n";}`,
    tests: [
      { input: "84 126\n", expectedOutput: "2 3\n", visibility: "SAMPLE" },
      { input: "25 10\n", expectedOutput: "5 2\n", visibility: "SAMPLE" },
      { input: "1 1\n", expectedOutput: "1 1\n", visibility: "HIDDEN" },
      { input: "17 19\n", expectedOutput: "17 19\n", visibility: "HIDDEN" },
      { input: "1000000000000000000 250000000000000000\n", expectedOutput: "4 1\n", visibility: "HIDDEN" },
      { input: "999999999999999999 999999999999999999\n", expectedOutput: "1 1\n", visibility: "HIDDEN" },
      { input: "999999999999999999 1000000000000000000\n", expectedOutput: "999999999999999999 1000000000000000000\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-impl-015",
    slug: "integer-squares-in-interval",
    title: "Integer Squares in an Interval",
    difficulty: "EASY",
    tags: ["implementation", "integer-math", "binary-search"],
    timeLimitMs: 1000,
    statement:
      "Given an inclusive interval [L,R], count the nonnegative integers x for which L <= x*x <= R. The value zero is included when L=0. For [10,50], the valid roots are 4, 5, 6, and 7, so the answer is 4. In [0,16], roots 0 through 4 qualify, giving 5.\n\nSample Input\n10 50\n\nSample Output\n4\n\nSample Input\n0 16\n\nSample Output\n5",
    inputFormat: "Two integers L and R, with L <= R.",
    outputFormat: "Print the number of qualifying nonnegative integers.",
    constraints: "0 <= L <= R <= 10^18.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
long long root(long long x){long long lo=0,hi=1000000001LL;while(lo+1<hi){long long m=(lo+hi)/2;if(m<=x/m)lo=m;else hi=m;}return lo;}
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);long long l,r;if(!(cin>>l>>r))return 0;long long a=root(l),b=root(r);if(a*a<l)++a;cout<<max(0LL,b-a+1)<<"\n";}`,
    tests: [
      { input: "10 50\n", expectedOutput: "4\n", visibility: "SAMPLE" },
      { input: "0 16\n", expectedOutput: "5\n", visibility: "SAMPLE" },
      { input: "1 1\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "2 3\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "15 25\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "999999999999999999 1000000000000000000\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "0 1000000000000000000\n", expectedOutput: "1000000001\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-impl-016",
    slug: "modular-power-with-large-exponent",
    title: "Modular Power with a Large Exponent",
    difficulty: "MEDIUM",
    tags: ["implementation", "modular-arithmetic", "binary-exponentiation"],
    timeLimitMs: 1500,
    statement:
      "Compute A raised to the power E modulo M, where E is nonnegative. The answer is the least nonnegative residue. When M=1 the answer is zero, including when E=0. For 3^13 modulo 100, the result is 23; for 2^10 modulo 1000, the result is 24.\n\nSample Input\n3 13 100\n\nSample Output\n23\n\nSample Input\n2 10 1000\n\nSample Output\n24",
    inputFormat: "Three integers A, E, and M.",
    outputFormat: "Print (A^E) mod M.",
    constraints: "0 <= A <= 10^18, 0 <= E <= 10^18, 1 <= M <= 10^9+7.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);long long a,e,m;if(!(cin>>a>>e>>m))return 0;a%=m;long long r=1%m;while(e){if(e&1)r=r*a%m;a=a*a%m;e>>=1;}cout<<r<<"\n";}`,
    tests: [
      { input: "3 13 100\n", expectedOutput: "23\n", visibility: "SAMPLE" },
      { input: "2 10 1000\n", expectedOutput: "24\n", visibility: "SAMPLE" },
      { input: "7 0 13\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "9 0 1\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "0 999999999999999999 97\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "1000000000000000000 1 1000000007\n", expectedOutput: "49\n", visibility: "HIDDEN" },
      { input: "2 1000000000000000000 1000000007\n", expectedOutput: "719476260\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-impl-017",
    slug: "divisible-by-exactly-one",
    title: "Divisible by Exactly One",
    difficulty: "MEDIUM",
    tags: ["implementation", "number-theory", "inclusion-exclusion"],
    timeLimitMs: 1500,
    statement:
      "For integers in the inclusive interval [L,R], count those divisible by exactly one of A and B. A number divisible by both must not be counted. All divisors are positive. For [1,20], A=4 and B=6, the answer is 6: four values are multiples of 4 only and two are multiples of 6 only. For [10,30] with divisors 5 and 7, there are five multiples of 5 and three of 7, with no overlap, so the answer is 8.\n\nSample Input\n1 20 4 6\n\nSample Output\n6\n\nSample Input\n10 30 5 7\n\nSample Output\n8",
    inputFormat: "Four integers L, R, A, and B.",
    outputFormat: "Print the number of integers in [L,R] divisible by exactly one divisor.",
    constraints: "1 <= L <= R <= 10^18; 1 <= A, B <= 10^9.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
long long gcdll(long long a,long long b){while(b){long long t=a%b;a=b;b=t;}return a;}
long long upto(long long x,long long d){return x/d;}
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);long long l,r,a,b;if(!(cin>>l>>r>>a>>b))return 0;long long g=gcdll(a,b),q=a/g;if(q>r/b){long long ca=upto(r,a)-upto(l-1,a),cb=upto(r,b)-upto(l-1,b);cout<<ca+cb<<"\n";return 0;}long long d=q*b;auto cnt=[&](long long z){return upto(z,a)+upto(z,b)-2*upto(z,d);};cout<<cnt(r)-cnt(l-1)<<"\n";}`,
    tests: [
      { input: "1 20 4 6\n", expectedOutput: "6\n", visibility: "SAMPLE" },
      { input: "10 30 5 7\n", expectedOutput: "8\n", visibility: "SAMPLE" },
      { input: "1 1 1 2\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "1 100 5 5\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "10 10 2 5\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "1 1000000000000000000 2 3\n", expectedOutput: "500000000000000001\n", visibility: "HIDDEN" },
      { input: "999999999999999900 1000000000000000000 999999937 999999929\n", expectedOutput: "0\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-impl-018",
    slug: "weighted-polynomial-residue",
    title: "Weighted Polynomial Residue",
    difficulty: "MEDIUM",
    tags: ["implementation", "polynomials", "modular-arithmetic"],
    timeLimitMs: 2000,
    statement:
      "A polynomial is supplied by its coefficients c0,c1,...,cn in ascending power order. Evaluate c0 + c1*x + ... + cn*x^n modulo M and print the least nonnegative residue. Coefficients may be negative; normalize the final result into [0,M-1]. For 2 - x + 4x^2 at x=3 modulo 100, the value is 35. For 5+3x at x=-2 modulo 7, the value is -1, represented as 6.\n\nSample Input\n2 3 100\n2 -1 4\n\nSample Output\n35\n\nSample Input\n1 -2 7\n5 3\n\nSample Output\n6",
    inputFormat: "Line 1 contains n, x, and M. Line 2 contains n+1 signed coefficients c0 through cn.",
    outputFormat: "Print the polynomial value modulo M in the range [0,M-1].",
    constraints: "0 <= n <= 200000; |x| <= 10^9; 1 <= M <= 10^9+7; |ci| <= 10^9.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;long long x,m;if(!(cin>>n>>x>>m))return 0;vector<long long>c(n+1);for(auto&v:c)cin>>v;long long r=0,xx=((x%m)+m)%m;for(int i=n;i>=0;--i){r=(r*xx+c[i])%m;if(r<0)r+=m;}cout<<r<<"\n";}`,
    tests: [
      { input: "2 3 100\n2 -1 4\n", expectedOutput: "35\n", visibility: "SAMPLE" },
      { input: "1 -2 7\n5 3\n", expectedOutput: "6\n", visibility: "SAMPLE" },
      { input: "0 999999999 13\n-1\n", expectedOutput: "12\n", visibility: "HIDDEN" },
      { input: "1 0 10\n7 -9\n", expectedOutput: "7\n", visibility: "HIDDEN" },
      { input: "2 2 1000\n1 2 3\n", expectedOutput: "17\n", visibility: "HIDDEN" },
      { input: "3 1 97\n-1 -2 -3 -4\n", expectedOutput: "87\n", visibility: "HIDDEN" },
      { input: "2 1000000000 1000000007\n1000000000 -1000000000 1000000000\n", expectedOutput: "999999608\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-impl-019",
    slug: "digit-sum-residue-census",
    title: "Digit-Sum Residue Census",
    difficulty: "MEDIUM",
    tags: ["implementation", "digit-dp", "dynamic-programming"],
    timeLimitMs: 2000,
    statement:
      "For each integer x in the inclusive interval [L,R], add its decimal digits and take the sum modulo M. Count the values whose remainder is exactly Q. Zero is represented by the single digit 0, so its digit-sum remainder is zero. For [0,20], M=3, and Q=1, seven values qualify: 1, 4, 7, 10, 13, 16, and 19. For [18,30] modulo 2, the even digit-sum values are 19, 20, 22, 24, 26, and 28.\n\nSample Input\n0 20 3 1\n\nSample Output\n7\n\nSample Input\n18 30 2 0\n\nSample Output\n6",
    inputFormat: "Four integers L, R, M, and Q.",
    outputFormat: "Print the number of integers x in [L,R] whose digit sum modulo M equals Q.",
    constraints: "0 <= L <= R <= 10^18; 1 <= M <= 9; 0 <= Q < M.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
long long countTo(long long x,int m,int target){if(x<0)return 0;string s=to_string(x);long long dp[2][10]={};dp[1][0]=1;for(char ch:s){int lim=ch-'0';long long ndp[2][10]={};for(int tight=0;tight<=1;++tight)for(int r=0;r<m;++r)if(dp[tight][r]){int top=tight?lim:9;for(int d=0;d<=top;++d){int nt=tight&&(d==lim);ndp[nt][(r+d)%m]+=dp[tight][r];}}memcpy(dp,ndp,sizeof(dp));}return dp[0][target]+dp[1][target];}
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);long long l,r;int m,q;if(!(cin>>l>>r>>m>>q))return 0;cout<<countTo(r,m,q)-countTo(l-1,m,q)<<"\n";}`,
    tests: [
      { input: "0 20 3 1\n", expectedOutput: "7\n", visibility: "SAMPLE" },
      { input: "18 30 2 0\n", expectedOutput: "6\n", visibility: "SAMPLE" },
      { input: "0 0 1 0\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "0 9 3 0\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: "0 99 9 0\n", expectedOutput: "12\n", visibility: "HIDDEN" },
      { input: "100 100 1 0\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "999999999999999999 1000000000000000000 9 0\n", expectedOutput: "1\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-impl-020",
    slug: "integer-right-triangles-by-perimeter",
    title: "Integer Right Triangles by Perimeter",
    difficulty: "MEDIUM",
    tags: ["implementation", "number-theory", "euclid-formula"],
    timeLimitMs: 2000,
    statement:
      "Given a perimeter P, count the distinct integer-sided right triangles whose side lengths sum to P. Side order does not create a new triangle. Count positive integer triples a<b<c satisfying a^2+b^2=c^2 and a+b+c=P. For P=120, three triangles qualify; for P=30, only (5,12,13) qualifies.\n\nSample Input\n120\n\nSample Output\n3\n\nSample Input\n30\n\nSample Output\n1",
    inputFormat: "One positive integer perimeter P.",
    outputFormat: "Print the number of qualifying triangles.",
    constraints: "1 <= P <= 1000000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
long long gcdll(long long a,long long b){while(b){long long t=a%b;a=b;b=t;}return a;}
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);long long p;if(!(cin>>p))return 0;long long ans=0;for(long long m=2;2*m*(m+1)<=p;++m)for(long long n=1;n<m&&2*m*(m+n)<=p;++n)if(((m-n)&1)&&gcdll(m,n)==1&&p%(2*m*(m+n))==0)++ans;cout<<ans<<"\n";}`,
    tests: [
      { input: "120\n", expectedOutput: "3\n", visibility: "SAMPLE" },
      { input: "30\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "1\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "11\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "12\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "60\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "1000000\n", expectedOutput: "2\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-array-011",
    slug: "merge-calibrated-streams",
    title: "Merge Calibrated Streams",
    difficulty: "EASY",
    tags: ["arrays", "merging", "two-pointers"],
    timeLimitMs: 1200,
    statement:
      "Two sensors each report their readings in nondecreasing order. Merge the two streams into one nondecreasing sequence, keeping every reading, including duplicates. If equal readings occur in both streams, their order in the output does not matter. For streams [1,4,9] and [2,4,8], the merged sequence is [1,2,4,4,8,9]. The streams [-5,7] and [-8,-5,0,7] merge to [-8,-5,-5,0,7,7].\n\nSample Input\n3 3\n1 4 9\n2 4 8\n\nSample Output\n1 2 4 4 8 9\n\nSample Input\n2 4\n-5 7\n-8 -5 0 7\n\nSample Output\n-8 -5 -5 0 7 7",
    inputFormat: "Line 1 contains n and m. Lines 2 and 3 contain the n and m readings in nondecreasing order; a line may be empty when its count is zero.",
    outputFormat: "Print all n+m readings in nondecreasing order, separated by spaces.",
    constraints: "0 <= n,m <= 200000; 1 <= n+m <= 200000; each reading is in [-10^9,10^9].",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,m;if(!(cin>>n>>m))return 0;vector<long long>a(n),b(m);for(auto&x:a)cin>>x;for(auto&x:b)cin>>x;int i=0,j=0;bool first=true;while(i<n||j<m){long long x;if(j==m||(i<n&&a[i]<=b[j]))x=a[i++];else x=b[j++];if(!first)cout<<' ';first=false;cout<<x;}cout<<"\n";}`,
    tests: [
      { input: "3 3\n1 4 9\n2 4 8\n", expectedOutput: "1 2 4 4 8 9\n", visibility: "SAMPLE" },
      { input: "2 4\n-5 7\n-8 -5 0 7\n", expectedOutput: "-8 -5 -5 0 7 7\n", visibility: "SAMPLE" },
      { input: "1 0\n4\n\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: "0 3\n\n-2 0 8\n", expectedOutput: "-2 0 8\n", visibility: "HIDDEN" },
      { input: "3 2\n1 1 1\n1 1\n", expectedOutput: "1 1 1 1 1\n", visibility: "HIDDEN" },
      { input: "2 2\n-1000000000 0\n1 1000000000\n", expectedOutput: "-1000000000 0 1 1000000000\n", visibility: "HIDDEN" },
      { input: "4 3\n-9 -2 5 11\n-10 -2 12\n", expectedOutput: "-10 -9 -2 -2 5 11 12\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-array-012",
    slug: "best-circular-harvest-window",
    title: "Best Circular Harvest Window",
    difficulty: "EASY",
    tags: ["arrays", "sliding-window", "circular-arrays"],
    timeLimitMs: 1200,
    statement:
      "A circular field has n plots with possibly negative harvest values. Choose exactly k consecutive plots, moving forward around the circle; a window may wrap from the last plot to the first. Print the largest possible sum. For values [-2,5,-1,4,-3] and k=3, the best window is [5,-1,4] with sum 8. For [1,2,3,4] and k=2, the best window is [3,4], with sum 7.\n\nSample Input\n5 3\n-2 5 -1 4 -3\n\nSample Output\n8\n\nSample Input\n4 2\n1 2 3 4\n\nSample Output\n7",
    inputFormat: "Line 1 contains n and k. Line 2 contains n integer harvest values.",
    outputFormat: "Print the maximum sum of any circular window of exactly k plots.",
    constraints: "1 <= k <= n <= 200000; each value is in [-10^9,10^9].",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,k;if(!(cin>>n>>k))return 0;vector<long long>a(n);for(auto&x:a)cin>>x;long long cur=0;for(int i=0;i<k;++i)cur+=a[i];long long best=cur;for(int s=1;s<n;++s){cur-=a[s-1];cur+=a[(s+k-1)%n];best=max(best,cur);}cout<<best<<"\n";}`,
    tests: [
      { input: "5 3\n-2 5 -1 4 -3\n", expectedOutput: "8\n", visibility: "SAMPLE" },
      { input: "4 2\n1 2 3 4\n", expectedOutput: "7\n", visibility: "SAMPLE" },
      { input: "1 1\n-7\n", expectedOutput: "-7\n", visibility: "HIDDEN" },
      { input: "4 4\n-1 2 -3 4\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "5 2\n-8 -3 -5 -2 -9\n", expectedOutput: "-7\n", visibility: "HIDDEN" },
      { input: "5 3\n10 -100 10 10 -100\n", expectedOutput: "20\n", visibility: "HIDDEN" },
      { input: "6 1\n1000000000 -1000000000 7 8 9 10\n", expectedOutput: "1000000000\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-array-013",
    slug: "best-single-market-swing",
    title: "Best Single Market Swing",
    difficulty: "EASY",
    tags: ["arrays", "greedy", "running-minimum"],
    timeLimitMs: 1000,
    statement:
      "A list gives an asset's price on consecutive days. You may buy on one day and sell on a strictly later day, or make no trade. Find the greatest possible nonnegative profit. With prices [9,2,7,1,8,3,6], buying at 1 and selling at 8 yields 7. With prices [1,5,2,8,3], buying at 1 and selling at 8 also yields the best profit, 7.\n\nSample Input\n7\n9 2 7 1 8 3 6\n\nSample Output\n7\n\nSample Input\n5\n1 5 2 8 3\n\nSample Output\n7",
    inputFormat: "Line 1 contains n. Line 2 contains n prices.",
    outputFormat: "Print the maximum profit, or zero when every later price is no higher than its earlier price.",
    constraints: "1 <= n <= 200000; 0 <= each price <= 10^9.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;long long x,mn=LLONG_MAX,ans=0;for(int i=0;i<n;++i){cin>>x;if(i)ans=max(ans,x-mn);mn=min(mn,x);}cout<<ans<<"\n";}`,
    tests: [
      { input: "7\n9 2 7 1 8 3 6\n", expectedOutput: "7\n", visibility: "SAMPLE" },
      { input: "5\n1 5 2 8 3\n", expectedOutput: "7\n", visibility: "SAMPLE" },
      { input: "1\n0\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "4\n9 7 4 1\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "2\n0 1000000000\n", expectedOutput: "1000000000\n", visibility: "HIDDEN" },
      { input: "6\n5 1 2 3 4 0\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "5\n4 4 4 4 4\n", expectedOutput: "0\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-array-014",
    slug: "count-balanced-safe-cuts",
    title: "Count Balanced Safe Cuts",
    difficulty: "EASY",
    tags: ["arrays", "prefix-sums", "partitioning"],
    timeLimitMs: 1000,
    statement:
      "A sequence of signed measurements may be cut between two neighboring entries to create left and right batches. Count cuts where the two batch sums are equal and the final value in the left batch is no greater than the first value in the right batch. Both batches must be nonempty. For [1,2,2,1], the middle cut has sums 3 and 3 and satisfies the boundary check, so the answer is 1. For [4,-1,1,2], the cut after -1 has sums 3 and 3 and also satisfies the check.\n\nSample Input\n4\n1 2 2 1\n\nSample Output\n1\n\nSample Input\n4\n4 -1 1 2\n\nSample Output\n1",
    inputFormat: "Line 1 contains n. Line 2 contains n integers.",
    outputFormat: "Print the number of cuts satisfying both conditions.",
    constraints: "1 <= n <= 200000; -10^9 <= each value <= 10^9.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<long long>a(n);long long total=0;for(auto&x:a){cin>>x;total+=x;}long long left=0,ans=0;for(int i=0;i+1<n;++i){left+=a[i];if(left==total-left&&a[i]<=a[i+1])++ans;}cout<<ans<<"\n";}`,
    tests: [
      { input: "4\n1 2 2 1\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "4\n4 -1 1 2\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "1\n1000000000\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "2\n1 1\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "4\n0 0 0 0\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "4\n1 -1 1 -1\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "4\n1000000000 -1000000000 -1000000000 1000000000\n", expectedOutput: "1\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-array-015",
    slug: "minimum-parity-balancing-erasure",
    title: "Minimum Parity-Balancing Erasure",
    difficulty: "MEDIUM",
    tags: ["arrays", "prefix-sums", "hash-maps"],
    timeLimitMs: 2000,
    statement:
      "A sequence is parity-balanced when it contains the same number of even and odd values. You may erase one contiguous block, including an empty block, but at least one value must remain. Find the minimum block length that leaves a parity-balanced sequence, or print -1 if this is impossible. Negative values are even exactly when divisible by 2. From [2,4,7,9,6], erasing the single 2 leaves two evens and two odds. The already balanced sequence [1,2,3,4] needs no erasure.\n\nSample Input\n5\n2 4 7 9 6\n\nSample Output\n1\n\nSample Input\n4\n1 2 3 4\n\nSample Output\n0",
    inputFormat: "Line 1 contains n. Line 2 contains n signed integers.",
    outputFormat: "Print the minimum number of consecutive values to erase, or -1 if no allowed erasure leaves a nonempty balanced sequence.",
    constraints: "1 <= n <= 200000; -10^9 <= each value <= 10^9.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;vector<int>a(n);int total=0;for(int&x:a){cin>>x;total+=(x%2==0?1:-1);}if(total==0){cout<<0<<"\n";return 0;}unordered_map<int,int>last;last[0]=0;int pref=0,ans=n;for(int j=1;j<=n;++j){pref+=(a[j-1]%2==0?1:-1);auto it=last.find(pref-total);if(it!=last.end()&&j-it->second<n)ans=min(ans,j-it->second);last[pref]=j;}cout<<(ans==n?-1:ans)<<"\n";}`,
    tests: [
      { input: "5\n2 4 7 9 6\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "4\n1 2 3 4\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "1\n-9\n", expectedOutput: "-1\n", visibility: "HIDDEN" },
      { input: "3\n2 4 6\n", expectedOutput: "-1\n", visibility: "HIDDEN" },
      { input: "3\n1 1 2\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "6\n2 4 6 1 3 8\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "5\n1000000000 -1000000000 999999999 -999999999 0\n", expectedOutput: "1\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-array-016",
    slug: "subarrays-with-exactly-k-labels",
    title: "Subarrays with Exactly K Labels",
    difficulty: "MEDIUM",
    tags: ["arrays", "sliding-window", "hash-maps"],
    timeLimitMs: 2500,
    statement:
      "A contiguous part of an array is called a subarray. Count subarrays containing exactly K distinct values. Different start or end indices count as different subarrays. For [1,2,1,2,3] with K=2, there are 7 such subarrays. For [4,4,5,4,4] with K=1, the subarrays contained in each constant run contribute 3+1+3=7.\n\nSample Input\n5 2\n1 2 1 2 3\n\nSample Output\n7\n\nSample Input\n5 1\n4 4 5 4 4\n\nSample Output\n7",
    inputFormat: "Line 1 contains n and K. Line 2 contains n integer labels.",
    outputFormat: "Print the number of subarrays containing exactly K distinct labels.",
    constraints: "1 <= K <= n <= 200000; -10^9 <= each label <= 10^9.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
long long atMost(const vector<int>&a,int k){if(k<0)return 0;unordered_map<int,int>f;int l=0;long long ans=0;for(int r=0;r<(int)a.size();++r){if(++f[a[r]]==1)--k;while(k<0){if(--f[a[l]]==0)++k, f.erase(a[l]);++l;}ans+=r-l+1;}return ans;}
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,k;if(!(cin>>n>>k))return 0;vector<int>a(n);for(auto&x:a)cin>>x;cout<<atMost(a,k)-atMost(a,k-1)<<"\n";}`,
    tests: [
      { input: "5 2\n1 2 1 2 3\n", expectedOutput: "7\n", visibility: "SAMPLE" },
      { input: "5 1\n4 4 5 4 4\n", expectedOutput: "7\n", visibility: "SAMPLE" },
      { input: "1 1\n0\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "5 5\n1 2 3 4 5\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "4 2\n7 7 7 7\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "6 2\n1 2 1 3 2 3\n", expectedOutput: "10\n", visibility: "HIDDEN" },
      { input: "5 1\n1000000000 -1000000000 1000000000 -1000000000 1000000000\n", expectedOutput: "5\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-array-017",
    slug: "live-range-sum-ledger",
    title: "Live Range-Sum Ledger",
    difficulty: "MEDIUM",
    tags: ["arrays", "fenwick-tree", "range-sum"],
    timeLimitMs: 2500,
    statement:
      "Maintain a ledger of n signed values. An update replaces the value at one index. A query asks for the sum in an inclusive index range. Process operations in order and print one answer for every query. Indices are one-based. For the first example, the query returns 9; after changing the second value to 10, later queries return 16 and 19. In the second example, the initial total is 6, and the updated first value is 5.\n\nSample Input\n4 4\n2 3 4 5\nQ 1 3\nU 2 10\nQ 1 3\nQ 2 4\n\nSample Output\n9\n16\n19\n\nSample Input\n3 3\n-1 0 7\nQ 1 3\nU 1 5\nQ 1 1\n\nSample Output\n6\n5",
    inputFormat: "Line 1 contains n and q. Line 2 contains the initial values. Each of the next q lines is `U i x` (replace index i by x) or `Q l r` (query inclusive range [l,r]).",
    outputFormat: "Print each range-query sum on its own line.",
    constraints: "1 <= n,q <= 200000; 1 <= i,l <= r <= n; initial and replacement values are in [-10^9,10^9].",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
struct BIT{int n;vector<long long>b;BIT(int n):n(n),b(n+1){}void add(int i,long long v){for(;i<=n;i+=i&-i)b[i]+=v;}long long sum(int i){long long s=0;for(;i;i-=i&-i)s+=b[i];return s;}};
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,q;if(!(cin>>n>>q))return 0;vector<long long>a(n+1);BIT bit(n);for(int i=1;i<=n;++i){cin>>a[i];bit.add(i,a[i]);}while(q--){char op;cin>>op;if(op=='U'){int i;long long x;cin>>i>>x;bit.add(i,x-a[i]);a[i]=x;}else{int l,r;cin>>l>>r;cout<<bit.sum(r)-bit.sum(l-1)<<"\n";}}}`,
    tests: [
      { input: "4 4\n2 3 4 5\nQ 1 3\nU 2 10\nQ 1 3\nQ 2 4\n", expectedOutput: "9\n16\n19\n", visibility: "SAMPLE" },
      { input: "3 3\n-1 0 7\nQ 1 3\nU 1 5\nQ 1 1\n", expectedOutput: "6\n5\n", visibility: "SAMPLE" },
      { input: "1 1\n1000000000\nQ 1 1\n", expectedOutput: "1000000000\n", visibility: "HIDDEN" },
      { input: "2 3\n-5 8\nQ 1 2\nU 2 -9\nQ 1 2\n", expectedOutput: "3\n-14\n", visibility: "HIDDEN" },
      { input: "4 4\n1 2 3 4\nU 3 3\nU 3 -3\nQ 3 3\nQ 1 4\n", expectedOutput: "-3\n4\n", visibility: "HIDDEN" },
      { input: "5 3\n1000000000 1000000000 1000000000 1000000000 1000000000\nQ 1 5\nU 5 -1000000000\nQ 4 5\n", expectedOutput: "5000000000\n0\n", visibility: "HIDDEN" },
      { input: "3 2\n-1000000000 1000000000 -1000000000\nQ 1 3\nQ 2 2\n", expectedOutput: "-1000000000\n1000000000\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-array-018",
    slug: "minimize-largest-contiguous-load",
    title: "Minimize the Largest Contiguous Load",
    difficulty: "MEDIUM",
    tags: ["arrays", "binary-search", "greedy"],
    timeLimitMs: 2000,
    statement:
      "In order, divide n nonnegative workloads into exactly k nonempty contiguous groups. The load of a group is the sum of its workloads. Minimize the largest group load and print that minimum. For [7,2,5,10,8] split into two groups, the best cut is [7,2,5] and [10,8], with maximum load 18. For [1,2,3,4] split into three groups, grouping [1,2], [3], and [4] gives the minimum maximum load 4.\n\nSample Input\n5 2\n7 2 5 10 8\n\nSample Output\n18\n\nSample Input\n4 3\n1 2 3 4\n\nSample Output\n4",
    inputFormat: "Line 1 contains n and k. Line 2 contains n nonnegative workload values.",
    outputFormat: "Print the smallest possible maximum group sum.",
    constraints: "1 <= k <= n <= 200000; 0 <= each workload <= 10^9.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,k;if(!(cin>>n>>k))return 0;vector<long long>a(n);long long lo=0,hi=0;for(auto&x:a){cin>>x;lo=max(lo,x);hi+=x;}auto ok=[&](long long cap){int groups=1;long long s=0;for(long long x:a){if(s+x>cap){++groups;s=0;}s+=x;}return groups<=k;};while(lo<hi){long long mid=lo+(hi-lo)/2;if(ok(mid))hi=mid;else lo=mid+1;}cout<<lo<<"\n";}`,
    tests: [
      { input: "5 2\n7 2 5 10 8\n", expectedOutput: "18\n", visibility: "SAMPLE" },
      { input: "4 3\n1 2 3 4\n", expectedOutput: "4\n", visibility: "SAMPLE" },
      { input: "1 1\n0\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "5 5\n1 2 3 4 5\n", expectedOutput: "5\n", visibility: "HIDDEN" },
      { input: "4 1\n3 0 5 2\n", expectedOutput: "10\n", visibility: "HIDDEN" },
      { input: "6 3\n0 0 0 0 0 0\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "3 2\n1000000000 1000000000 1000000000\n", expectedOutput: "2000000000\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-array-019",
    slug: "longest-parity-alternating-run",
    title: "Longest Parity-Alternating Run",
    difficulty: "MEDIUM",
    tags: ["arrays", "parity", "linear-scan"],
    timeLimitMs: 1500,
    statement:
      "A run is a contiguous sequence in which every neighboring pair has opposite parity. Negative integers are even when divisible by 2. Find the maximum length of such a run; a one-element array has answer 1. For [4,7,2,9,6,8], the longest run is [4,7,2,9,6], of length 5. Five consecutive odd values have no alternating pair, so [1,3,5,7,9] has answer 1.\n\nSample Input\n6\n4 7 2 9 6 8\n\nSample Output\n5\n\nSample Input\n5\n1 3 5 7 9\n\nSample Output\n1",
    inputFormat: "Line 1 contains n. Line 2 contains n integers.",
    outputFormat: "Print the maximum length of a contiguous parity-alternating run.",
    constraints: "1 <= n <= 200000; -10^9 <= each value <= 10^9.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;if(!(cin>>n))return 0;long long prev,x;cin>>prev;int cur=1,best=1;for(int i=1;i<n;++i){cin>>x;if((prev%2+2)%2!=(x%2+2)%2)++cur;else cur=1;best=max(best,cur);prev=x;}cout<<best<<"\n";}`,
    tests: [
      { input: "6\n4 7 2 9 6 8\n", expectedOutput: "5\n", visibility: "SAMPLE" },
      { input: "5\n1 3 5 7 9\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "1\n-1000000000\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "4\n-3 2 -1 8\n", expectedOutput: "4\n", visibility: "HIDDEN" },
      { input: "5\n2 4 6 8 10\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "7\n1 2 4 3 6 9 12\n", expectedOutput: "5\n", visibility: "HIDDEN" },
      { input: "4\n1000000000 -999999999 1000000000 -999999999\n", expectedOutput: "4\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-array-020",
    slug: "maximum-sum-of-k-separated-segments",
    title: "Maximum Sum of K Separated Segments",
    difficulty: "HARD",
    tags: ["arrays", "dynamic-programming", "prefix-sums"],
    timeLimitMs: 5000,
    statement:
      "Choose exactly K nonempty, non-overlapping contiguous segments from an integer array. Segments may be adjacent, but they must use disjoint indices. Every segment must have length at least L. Maximize the sum of all chosen elements; values may be negative, so choosing fewer segments is not allowed. For [1,-2,3,4,-1,2,1], K=2 and L=2, choosing [3,4] and [2,1] gives the maximum sum 10. For [-5,4,6,-2,1], one segment of length at least two is best as [4,6], with sum 10.\n\nSample Input\n7 2 2\n1 -2 3 4 -1 2 1\n\nSample Output\n10\n\nSample Input\n5 1 2\n-5 4 6 -2 1\n\nSample Output\n10",
    inputFormat: "Line 1 contains n, K, and L. Line 2 contains n integers.",
    outputFormat: "Print the maximum total sum over exactly K qualifying disjoint segments.",
    constraints: "1 <= n <= 5000; 1 <= K <= 30; 1 <= L <= n; K*L <= n; -10^9 <= each value <= 10^9.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n,k,L;if(!(cin>>n>>k>>L))return 0;vector<long long>p(n+1);for(int i=1;i<=n;++i){long long x;cin>>x;p[i]=p[i-1]+x;}const long long NEG=LLONG_MIN/4;vector<long long>prev(n+1,0),cur(n+1,NEG);for(int t=1;t<=k;++t){fill(cur.begin(),cur.end(),NEG);long long best=NEG;for(int i=1;i<=n;++i){int j=i-L;if(j>=0&&prev[j]!=NEG)best=max(best,prev[j]-p[j]);cur[i]=cur[i-1];if(best!=NEG)cur[i]=max(cur[i],p[i]+best);}prev.swap(cur);}cout<<prev[n]<<"\n";}`,
    tests: [
      { input: "7 2 2\n1 -2 3 4 -1 2 1\n", expectedOutput: "10\n", visibility: "SAMPLE" },
      { input: "5 1 2\n-5 4 6 -2 1\n", expectedOutput: "10\n", visibility: "SAMPLE" },
      { input: "2 1 2\n-1000000000 1000000000\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "3 3 1\n-1 5 -2\n", expectedOutput: "2\n", visibility: "HIDDEN" },
      { input: "6 2 2\n-8 -7 4 5 -1 6\n", expectedOutput: "14\n", visibility: "HIDDEN" },
      { input: "5 1 5\n1 -2 3 -4 5\n", expectedOutput: "3\n", visibility: "HIDDEN" },
      { input: "8 2 2\n1000000000 -1000000000 1000000000 1000000000 -1000000000 1000000000 -1000000000 1000000000\n", expectedOutput: "3000000000\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-string-011",
    slug: "canonicalize-display-label",
    title: "Canonicalize a Display Label",
    difficulty: "EASY",
    tags: ["strings", "normalization", "implementation"],
    timeLimitMs: 1200,
    statement:
      "Canonicalize a label by converting ASCII uppercase letters to lowercase and treating spaces, underscores, and hyphens as separators. Replace each maximal run of separators between nonseparator characters with one hyphen, and remove separators from both ends. Letters and digits otherwise remain unchanged. If the line contains only separators, the result is the empty string. For the first example, outer spaces are removed and the two underscores become one hyphen. `North--Wing_7` likewise becomes `north-wing-7`.\n\nSample Input\n  CodeVector__Array  \n\nSample Output\ncodevector-array\n\nSample Input\nNorth--Wing_7\n\nSample Output\nnorth-wing-7",
    inputFormat: "One line of ASCII letters, digits, spaces, underscores, or hyphens. The line may contain leading or trailing separators.",
    outputFormat: "Print the canonicalized label on one line; print a blank line if it is empty.",
    constraints: "1 <= input line length <= 200000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);string s;getline(cin,s);string out;bool pending=false;for(unsigned char c:s){if(c==' '||c=='_'||c=='-'){if(!out.empty())pending=true;}else{if(pending)out.push_back('-');pending=false;out.push_back((char)tolower(c));}}cout<<out<<"\n";}`,
    tests: [
      { input: "  CodeVector__Array  \n", expectedOutput: "codevector-array\n", visibility: "SAMPLE" },
      { input: "North--Wing_7\n", expectedOutput: "north-wing-7\n", visibility: "SAMPLE" },
      { input: "A\n", expectedOutput: "a\n", visibility: "HIDDEN" },
      { input: "___---   \n", expectedOutput: "\n", visibility: "HIDDEN" },
      { input: "a__b--c   d\n", expectedOutput: "a-b-c-d\n", visibility: "HIDDEN" },
      { input: "Z9-0_x\n", expectedOutput: "z9-0-x\n", visibility: "HIDDEN" },
      { input: "Q__R___S---T\n", expectedOutput: "q-r-s-t\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-string-012",
    slug: "first-single-use-character",
    title: "First Single-Use Character",
    difficulty: "EASY",
    tags: ["strings", "frequency-counting", "hashing"],
    timeLimitMs: 1200,
    statement:
      "Given a nonempty string of English letters, find the zero-based index of its first character that occurs exactly once in the entire string. Matching is case-sensitive, so A and a are different characters. Print -1 if every character repeats. In `swiss`, the first single-use character is `w` at index 1. In `aabb`, every character repeats, so the answer is -1.\n\nSample Input\nswiss\n\nSample Output\n1\n\nSample Input\naabb\n\nSample Output\n-1",
    inputFormat: "One nonempty string S containing only uppercase and lowercase English letters.",
    outputFormat: "Print the zero-based index of the first character with frequency one, or -1 when none exists.",
    constraints: "1 <= |S| <= 200000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);string s;if(!(cin>>s))return 0;int f[256]={};for(unsigned char c:s)++f[c];for(int i=0;i<(int)s.size();++i)if(f[(unsigned char)s[i]]==1){cout<<i<<"\n";return 0;}cout<<-1<<"\n";}`,
    tests: [
      { input: "swiss\n", expectedOutput: "1\n", visibility: "SAMPLE" },
      { input: "aabb\n", expectedOutput: "-1\n", visibility: "SAMPLE" },
      { input: "Z\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "AaA\n", expectedOutput: "1\n", visibility: "HIDDEN" },
      { input: "abcabcx\n", expectedOutput: "6\n", visibility: "HIDDEN" },
      { input: "abccba\n", expectedOutput: "-1\n", visibility: "HIDDEN" },
      { input: "aAaa\n", expectedOutput: "1\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-string-013",
    slug: "lexicographically-smallest-rotation",
    title: "Lexicographically Smallest Rotation",
    difficulty: "MEDIUM",
    tags: ["strings", "rotation", "two-pointers"],
    timeLimitMs: 2000,
    statement:
      "A rotation of a string is formed by choosing a cut and moving the prefix after the suffix; the original string is also a rotation. Print the lexicographically smallest rotation. If several cut positions produce the same result, their common string is printed once. For `baca`, the smallest rotation is `abac`; `caba` has the same smallest rotation.\n\nSample Input\nbaca\n\nSample Output\nabac\n\nSample Input\ncaba\n\nSample Output\nabac",
    inputFormat: "One nonempty string S containing lowercase English letters.",
    outputFormat: "Print the lexicographically smallest rotation of S.",
    constraints: "1 <= |S| <= 200000.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);string s;if(!(cin>>s))return 0;int n=s.size(),i=0,j=1,k=0;while(i<n&&j<n&&k<n){char a=s[(i+k)%n],b=s[(j+k)%n];if(a==b){++k;continue;}if(a>b){i=i+k+1;if(i==j)++i;}else{j=j+k+1;if(i==j)++j;}k=0;}int p=min(i,j);cout<<s.substr(p)+s.substr(0,p)<<"\n";}`,
    tests: [
      { input: "baca\n", expectedOutput: "abac\n", visibility: "SAMPLE" },
      { input: "caba\n", expectedOutput: "abac\n", visibility: "SAMPLE" },
      { input: "a\n", expectedOutput: "a\n", visibility: "HIDDEN" },
      { input: "aaaaaa\n", expectedOutput: "aaaaaa\n", visibility: "HIDDEN" },
      { input: "dcba\n", expectedOutput: "adcb\n", visibility: "HIDDEN" },
      { input: "abab\n", expectedOutput: "abab\n", visibility: "HIDDEN" },
      { input: "zxyzz\n", expectedOutput: "xyzzz\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-string-014",
    slug: "earliest-wildcard-anagram-window",
    title: "Earliest Wildcard Anagram Window",
    difficulty: "MEDIUM",
    tags: ["strings", "sliding-window", "frequency-counting"],
    timeLimitMs: 2500,
    statement:
      "A pattern contains lowercase letters and `?` wildcards. Find the earliest zero-based starting index of a substring of the text whose length equals the pattern length and whose letter multiset can be rearranged to match the pattern, with each `?` matching any one letter. Equivalently, the substring must contain at least the required count of every non-wildcard pattern letter. Print -1 if there is no such window. In `cbaebabacd`, `cba` matches `a?c`, so the answer is 0. In `zzabxxac`, the first matching window is `xac` at index 5.\n\nSample Input\ncbaebabacd a?c\n\nSample Output\n0\n\nSample Input\nzzabxxac a?c\n\nSample Output\n5",
    inputFormat: "One line contains lowercase text T and pattern P, separated by a space.",
    outputFormat: "Print the earliest zero-based starting index of a matching window, or -1 if none exists.",
    constraints: "1 <= |P| <= |T| <= 200000; T contains lowercase English letters; P contains lowercase letters and `?`.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);string t,p;if(!(cin>>t>>p))return 0;int need[26]={},have[26]={},missing=0,m=p.size();for(char c:p)if(c!='?')++need[c-'a'];for(int i=0;i<26;++i)missing+=need[i];for(int i=0;i<(int)t.size();++i){int c=t[i]-'a';if(have[c]<need[c])--missing;++have[c];if(i>=m){c=t[i-m]-'a';if(have[c]<=need[c])++missing;--have[c];}if(i+1>=m&&missing==0){cout<<i-m+1<<"\n";return 0;}}cout<<-1<<"\n";}`,
    tests: [
      { input: "cbaebabacd a?c\n", expectedOutput: "0\n", visibility: "SAMPLE" },
      { input: "zzabxxac a?c\n", expectedOutput: "5\n", visibility: "SAMPLE" },
      { input: "a a\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "abc ???\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "bbbb aa?\n", expectedOutput: "-1\n", visibility: "HIDDEN" },
      { input: "abacaba aa?\n", expectedOutput: "0\n", visibility: "HIDDEN" },
      { input: "zzzzzzzzzz a?????????\n", expectedOutput: "-1\n", visibility: "HIDDEN" },
    ],
  }),
  authoredProblem({
    externalId: "cv-string-015",
    slug: "nested-group-reversal",
    title: "Nested Group Reversal",
    difficulty: "MEDIUM",
    tags: ["strings", "stack", "nested-structures"],
    timeLimitMs: 2500,
    statement:
      "A string contains lowercase letters and balanced parentheses. Recursively reverse the sequence of characters inside every parenthesized group, then remove all parentheses. Nested groups are processed before their containing group. For `a(bc(de)f)g`, the inner group becomes `ed`; reversing the outer group's resulting contents gives `fdecb`, so the final string is `afdecbg`. The single group in `a(ef)z` becomes `fe`, producing `afez`.\n\nSample Input\na(bc(de)f)g\n\nSample Output\nafdecbg\n\nSample Input\na(ef)z\n\nSample Output\nafez",
    inputFormat: "One nonempty string containing lowercase English letters and balanced parentheses.",
    outputFormat: "Print the transformed string with all parentheses removed.",
    constraints: "1 <= input length <= 200000; parentheses are properly nested; at most 100000 pairs occur.",
    referenceSolution: String.raw`#include <bits/stdc++.h>
using namespace std;
int main(){ios::sync_with_stdio(false);cin.tie(nullptr);string s;if(!(cin>>s))return 0;vector<int>mate(s.size()),st;for(int i=0;i<(int)s.size();++i){if(s[i]=='(')st.push_back(i);else if(s[i]==')'){int j=st.back();st.pop_back();mate[i]=j;mate[j]=i;}}string out;int dir=1;for(int i=0;i<(int)s.size();i+=dir){if(s[i]=='('||s[i]==')'){i=mate[i];dir=-dir;}else out.push_back(s[i]);}cout<<out<<"\n";}`,
    tests: [
      { input: "a(bc(de)f)g\n", expectedOutput: "afdecbg\n", visibility: "SAMPLE" },
      { input: "a(ef)z\n", expectedOutput: "afez\n", visibility: "SAMPLE" },
      { input: "x\n", expectedOutput: "x\n", visibility: "HIDDEN" },
      { input: "()\n", expectedOutput: "\n", visibility: "HIDDEN" },
      { input: "(abc)\n", expectedOutput: "cba\n", visibility: "HIDDEN" },
      { input: "((ab)c)\n", expectedOutput: "cab\n", visibility: "HIDDEN" },
      { input: "a(b(c)d(e)f)g\n", expectedOutput: "afedcbg\n", visibility: "HIDDEN" },
    ],
  }),
];
