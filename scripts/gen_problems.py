import json, heapq
from collections import Counter

def two_sum(nums, target):
    seen = {}
    for i, x in enumerate(nums):
        if target - x in seen: return [seen[target - x], i]
        seen[x] = i
def is_valid(s):
    st=[]; pairs={')':'(',']':'[','}':'{'}
    for c in s:
        if c in '([{': st.append(c)
        elif not st or st.pop()!=pairs[c]: return False
    return not st
def merge(iv):
    out=[]
    for a,b in sorted(iv):
        if out and a<=out[-1][1]: out[-1][1]=max(out[-1][1],b)
        else: out.append([a,b])
    return out
def longest(s):
    last={}; start=best=0
    for i,c in enumerate(s):
        if c in last and last[c]>=start: start=last[c]+1
        last[c]=i; best=max(best,i-start+1)
    return best
def group(words):
    g={}
    for w in words: g.setdefault(''.join(sorted(w)),[]).append(w)
    return list(g.values())
def topk(nums,k):
    return [x for x,_ in Counter(nums).most_common(k)]
def product(nums):
    n=len(nums); out=[1]*n; p=1
    for i in range(n): out[i]=p; p*=nums[i]
    p=1
    for i in range(n-1,-1,-1): out[i]*=p; p*=nums[i]
    return out
def rooms(iv):
    h=[]
    for a,b in sorted(iv):
        if h and h[0]<=a: heapq.heapreplace(h,b)
        else: heapq.heappush(h,b)
    return len(h)

P = [
 dict(id="two-sum", title="Two Sum", difficulty="Easy", py="two_sum", js="twoSum", params="nums, target", compare="sorted",
  prompt="Given a list of integers `nums` and an integer `target`, return the indices of the two numbers that add up to `target`. Exactly one answer exists, and you can't use the same element twice. Return the two indices in any order.",
  cases=[([[2,7,11,15],9]),([[3,2,4],6]),([[3,3],6]),([[-1,-2,-3,-4,-5],-8]),([[0,4,3,0],0]),([[1,5,9,13,2],15]),([list(range(1,10001)),19999])], f=two_sum),
 dict(id="valid-brackets", title="Valid Brackets", difficulty="Easy", py="is_valid", js="isValid", params="s", compare="exact",
  prompt="Given a string `s` made only of the characters `()[]{}`, return true if every bracket is closed by the same type of bracket in the right order, and false otherwise. An empty string is valid.",
  cases=[(["()"]),(["()[]{}"]),(["(]"]),(["([)]"]),(["{[]}"]),([""]),(["(("]),(["]"]),(["(("*500+"))"*500])], f=is_valid),
 dict(id="merge-intervals", title="Merge Intervals", difficulty="Medium", py="merge_intervals", js="mergeIntervals", params="intervals", compare="exact",
  prompt="Given a list of intervals `[start, end]`, merge all overlapping intervals and return them sorted by start. Intervals that touch, like [1,4] and [4,5], count as overlapping.",
  cases=[([[[1,3],[2,6],[8,10],[15,18]]]),([[[1,4],[4,5]]]),([[[1,4],[0,4]]]),([[[1,4],[2,3]]]),([[]]),([[[5,6]]]),([[[6,8],[1,9],[2,4],[4,7]]]),([[[1,2],[3,4],[5,6]]])], f=merge),
 dict(id="longest-unique", title="Longest Substring Without Repeats", difficulty="Medium", py="longest_unique", js="longestUnique", params="s", compare="exact",
  prompt="Given a string `s`, return the length of the longest substring that has no repeated characters.",
  cases=[(["abcabcbb"]),(["bbbbb"]),(["pwwkew"]),([""]),([" "]),(["dvdf"]),(["abba"]),(["abcdefghijklmnopqrstuvwxyz"*40])], f=longest),
 dict(id="group-anagrams", title="Group Anagrams", difficulty="Medium", py="group_anagrams", js="groupAnagrams", params="words", compare="groups",
  prompt="Given a list of lowercase words, group the words that are anagrams of each other. Return a list of groups. The order of the groups, and of words inside a group, does not matter.",
  cases=[([["eat","tea","tan","ate","nat","bat"]]),([[""]]),([["a"]]),([["abc","bca","cab","xyz","zyx","foo"]]),([[]]),([["ab","ba","ab"]])], f=group),
 dict(id="top-k", title="Top K Frequent", difficulty="Medium", py="top_k_frequent", js="topKFrequent", params="nums, k", compare="sorted",
  prompt="Given a list of integers `nums` and an integer `k`, return the `k` most frequent values, in any order. The answer is always unique.",
  cases=[([[1,1,1,2,2,3],2]),([[1],1]),([[4,4,4,-1,-1,7],1]),([[5,5,6,6,6,7,7,7,7],3]),([[3,0,1,0],1]),([[9]*50+[8]*40+[7]*30+[1,2,3],2])], f=topk),
 dict(id="product-except-self", title="Product Except Self", difficulty="Medium", py="product_except_self", js="productExceptSelf", params="nums", compare="exact",
  prompt="Given a list of integers `nums`, return a list where position i holds the product of every number except `nums[i]`. Solve it without division, in O(n) time.",
  cases=[([[1,2,3,4]]),([[-1,1,0,-3,3]]),([[2,3]]),([[0,0]]),([[5,1,1,1]]),([[-2,-3,4,1]])], f=product),
 dict(id="meeting-rooms", title="Meeting Rooms", difficulty="Medium", py="min_rooms", js="minRooms", params="intervals", compare="exact",
  prompt="Given a list of meetings as `[start, end]` times, return the smallest number of rooms needed so no two overlapping meetings share a room. A meeting that ends at 10 and one that starts at 10 can share a room.",
  cases=[([[[0,30],[5,10],[15,20]]]),([[[7,10],[2,4]]]),([[]]),([[[1,5],[5,10],[10,15]]]),([[[1,10],[2,9],[3,8],[4,7]]]),([[[9,10],[4,9],[4,17]]])], f=rooms),
]
out=[]
for p in P:
    f=p.pop('f')
    tests=[{"args":c,"expected":f(*json.loads(json.dumps(c)))} for c in p.pop('cases')]
    p['tests']=tests
    out.append(p)
BIG = {
  json.dumps(list(range(1,10001)), separators=(",",":")): "Array.from({ length: 10000 }, (_, i) => i + 1)",
  json.dumps("(("*500+"))"*500): '"((".repeat(500) + "))".repeat(500)',
  json.dumps("abcdefghijklmnopqrstuvwxyz"*40): '"abcdefghijklmnopqrstuvwxyz".repeat(40)',
  json.dumps([9]*50+[8]*40+[7]*30+[1,2,3], separators=(",",":")): "[...Array(50).fill(9), ...Array(40).fill(8), ...Array(30).fill(7), 1, 2, 3]",
}
lines=[]
for p in out:
    s=json.dumps(p, separators=(",",":"))
    for k,v in BIG.items(): s=s.replace(k,v)
    lines.append(" "+s+",")
print("export const PROBLEMS: Problem[] = [\n" + "\n".join(lines) + "\n];")
