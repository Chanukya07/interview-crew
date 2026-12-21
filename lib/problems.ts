// Problem bank. Expected outputs come from reference solutions in scripts/gen_problems.py.
// Server-only: hidden tests never go to the browser.
export type Compare = "exact" | "sorted" | "groups";
export type Problem = {
  id: string;
  title: string;
  difficulty: "Easy" | "Medium";
  py: string;
  js: string;
  params: string;
  compare: Compare;
  prompt: string;
  tests: { args: unknown[]; expected: unknown }[];
};

export const PROBLEMS: Problem[] = [
 {"id":"two-sum","title":"Two Sum","difficulty":"Easy","py":"two_sum","js":"twoSum","params":"nums, target","compare":"sorted","prompt":"Given a list of integers `nums` and an integer `target`, return the indices of the two numbers that add up to `target`. Exactly one answer exists, and you can't use the same element twice. Return the two indices in any order.","tests":[{"args":[[2,7,11,15],9],"expected":[0,1]},{"args":[[3,2,4],6],"expected":[1,2]},{"args":[[3,3],6],"expected":[0,1]},{"args":[[-1,-2,-3,-4,-5],-8],"expected":[2,4]},{"args":[[0,4,3,0],0],"expected":[0,3]},{"args":[[1,5,9,13,2],15],"expected":[3,4]},{"args":[Array.from({ length: 10000 }, (_, i) => i + 1),19999],"expected":[9998,9999]}]},
 {"id":"valid-brackets","title":"Valid Brackets","difficulty":"Easy","py":"is_valid","js":"isValid","params":"s","compare":"exact","prompt":"Given a string `s` made only of the characters `()[]{}`, return true if every bracket is closed by the same type of bracket in the right order, and false otherwise. An empty string is valid.","tests":[{"args":["()"],"expected":true},{"args":["()[]{}"],"expected":true},{"args":["(]"],"expected":false},{"args":["([)]"],"expected":false},{"args":["{[]}"],"expected":true},{"args":[""],"expected":true},{"args":["(("],"expected":false},{"args":["]"],"expected":false},{"args":["((".repeat(500) + "))".repeat(500)],"expected":true}]},
 {"id":"merge-intervals","title":"Merge Intervals","difficulty":"Medium","py":"merge_intervals","js":"mergeIntervals","params":"intervals","compare":"exact","prompt":"Given a list of intervals `[start, end]`, merge all overlapping intervals and return them sorted by start. Intervals that touch, like [1,4] and [4,5], count as overlapping.","tests":[{"args":[[[1,3],[2,6],[8,10],[15,18]]],"expected":[[1,6],[8,10],[15,18]]},{"args":[[[1,4],[4,5]]],"expected":[[1,5]]},{"args":[[[1,4],[0,4]]],"expected":[[0,4]]},{"args":[[[1,4],[2,3]]],"expected":[[1,4]]},{"args":[[]],"expected":[]},{"args":[[[5,6]]],"expected":[[5,6]]},{"args":[[[6,8],[1,9],[2,4],[4,7]]],"expected":[[1,9]]},{"args":[[[1,2],[3,4],[5,6]]],"expected":[[1,2],[3,4],[5,6]]}]},
 {"id":"longest-unique","title":"Longest Substring Without Repeats","difficulty":"Medium","py":"longest_unique","js":"longestUnique","params":"s","compare":"exact","prompt":"Given a string `s`, return the length of the longest substring that has no repeated characters.","tests":[{"args":["abcabcbb"],"expected":3},{"args":["bbbbb"],"expected":1},{"args":["pwwkew"],"expected":3},{"args":[""],"expected":0},{"args":[" "],"expected":1},{"args":["dvdf"],"expected":3},{"args":["abba"],"expected":2},{"args":["abcdefghijklmnopqrstuvwxyz".repeat(40)],"expected":26}]},
 {"id":"group-anagrams","title":"Group Anagrams","difficulty":"Medium","py":"group_anagrams","js":"groupAnagrams","params":"words","compare":"groups","prompt":"Given a list of lowercase words, group the words that are anagrams of each other. Return a list of groups. The order of the groups, and of words inside a group, does not matter.","tests":[{"args":[["eat","tea","tan","ate","nat","bat"]],"expected":[["eat","tea","ate"],["tan","nat"],["bat"]]},{"args":[[""]],"expected":[[""]]},{"args":[["a"]],"expected":[["a"]]},{"args":[["abc","bca","cab","xyz","zyx","foo"]],"expected":[["abc","bca","cab"],["xyz","zyx"],["foo"]]},{"args":[[]],"expected":[]},{"args":[["ab","ba","ab"]],"expected":[["ab","ba","ab"]]}]},
 {"id":"top-k","title":"Top K Frequent","difficulty":"Medium","py":"top_k_frequent","js":"topKFrequent","params":"nums, k","compare":"sorted","prompt":"Given a list of integers `nums` and an integer `k`, return the `k` most frequent values, in any order. The answer is always unique.","tests":[{"args":[[1,1,1,2,2,3],2],"expected":[1,2]},{"args":[[1],1],"expected":[1]},{"args":[[4,4,4,-1,-1,7],1],"expected":[4]},{"args":[[5,5,6,6,6,7,7,7,7],3],"expected":[7,6,5]},{"args":[[3,0,1,0],1],"expected":[0]},{"args":[[...Array(50).fill(9), ...Array(40).fill(8), ...Array(30).fill(7), 1, 2, 3],2],"expected":[9,8]}]},
 {"id":"product-except-self","title":"Product Except Self","difficulty":"Medium","py":"product_except_self","js":"productExceptSelf","params":"nums","compare":"exact","prompt":"Given a list of integers `nums`, return a list where position i holds the product of every number except `nums[i]`. Solve it without division, in O(n) time.","tests":[{"args":[[1,2,3,4]],"expected":[24,12,8,6]},{"args":[[-1,1,0,-3,3]],"expected":[0,0,9,0,0]},{"args":[[2,3]],"expected":[3,2]},{"args":[[0,0]],"expected":[0,0]},{"args":[[5,1,1,1]],"expected":[1,5,5,5]},{"args":[[-2,-3,4,1]],"expected":[-12,-8,6,24]}]},
 {"id":"meeting-rooms","title":"Meeting Rooms","difficulty":"Medium","py":"min_rooms","js":"minRooms","params":"intervals","compare":"exact","prompt":"Given a list of meetings as `[start, end]` times, return the smallest number of rooms needed so no two overlapping meetings share a room. A meeting that ends at 10 and one that starts at 10 can share a room.","tests":[{"args":[[[0,30],[5,10],[15,20]]],"expected":2},{"args":[[[7,10],[2,4]]],"expected":1},{"args":[[]],"expected":0},{"args":[[[1,5],[5,10],[10,15]]],"expected":1},{"args":[[[1,10],[2,9],[3,8],[4,7]]],"expected":4},{"args":[[[9,10],[4,9],[4,17]]],"expected":2}]},
];

export const VISIBLE_EXAMPLES = 2;

export function publicProblem(p: Problem) {
  return {
    id: p.id,
    title: p.title,
    difficulty: p.difficulty,
    prompt: p.prompt,
    examples: p.tests.slice(0, VISIBLE_EXAMPLES),
    hiddenCount: p.tests.length - VISIBLE_EXAMPLES,
    starter: {
      python: `def ${p.py}(${p.params}):\n    # your code here\n    pass\n`,
      javascript: `function ${p.js}(${p.params}) {\n  // your code here\n}\n`,
    },
  };
}

export type PublicProblem = ReturnType<typeof publicProblem>;
