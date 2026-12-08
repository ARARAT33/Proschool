export type ProblemDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface ArenaTestCase {
  label: string;
  args: unknown[];
  expected: unknown;
}

export interface ArenaProblem {
  id: string;
  title: string;
  difficulty: ProblemDifficulty;
  category: string;
  points: number;
  targetComplexity: string;
  prompt: string;
  examples: { input: string; output: string; explanation?: string }[];
  hints: string[];
  functionName: string;
  starterCode: string;
  optimalSolution: string;
  testCases: ArenaTestCase[];
}

export interface ArenaCaseOutcome {
  label: string;
  passed: boolean;
  expectedStr: string;
  actualStr: string;
  error?: string;
}

export interface ArenaJudgeResult {
  accepted: boolean;
  passedCount: number;
  totalCount: number;
  durationMs: number;
  compileError?: string;
  outcomes: ArenaCaseOutcome[];
}

export const ARENA_PROBLEMS: ArenaProblem[] = [
  {
    id: 'two-sum',
    title: '01. Two Sum (Hash Index Lookup)',
    difficulty: 'Easy',
    category: 'Arrays & Hashing',
    points: 100,
    targetComplexity: 'Time O(n) · Space O(n)',
    prompt:
      'Given an array of integers nums and an integer target, return indices [i, j] (i < j) of the two numbers such that they add up to target. Exactly one valid pair exists.',
    examples: [
      { input: 'nums = [2, 7, 11, 15], target = 9', output: '[0, 1]', explanation: 'nums[0] + nums[1] == 9' },
      { input: 'nums = [3, 2, 4], target = 6', output: '[1, 2]' },
    ],
    hints: ['Store each seen number mapped to its index in a JS Map for O(1) complement lookups.'],
    functionName: 'twoSum',
    starterCode: `function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}`,
    optimalSolution: `function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}`,
    testCases: [
      { label: 'Sorted 4 items', args: [[2, 7, 11, 15], 9], expected: [0, 1] },
      { label: 'Middle pair', args: [[3, 2, 4], 6], expected: [1, 2] },
      { label: 'Duplicate values', args: [[3, 3], 6], expected: [0, 1] },
      { label: 'Negatives & zero', args: [[-5, 0, 8, 5], 0], expected: [0, 3] },
    ],
  },
  {
    id: 'valid-parens',
    title: '02. Valid Bracket Sequence',
    difficulty: 'Easy',
    category: 'Stacks',
    points: 100,
    targetComplexity: 'Time O(n) · Space O(n)',
    prompt:
      'Given a string s containing only (), [], and {}, determine if every open bracket is closed by the same bracket type in the exact LIFO closing order.',
    examples: [
      { input: 's = "({[]})"', output: 'true' },
      { input: 's = "([)]"', output: 'false' },
    ],
    hints: ['Push expected closing delimiters onto a stack when seeing an opening bracket.'],
    functionName: 'isValidBrackets',
    starterCode: `function isValidBrackets(s) {\n  const pair = { '(': ')', '[': ']', '{': '}' };\n  const stack = [];\n  for (const ch of s) {\n    if (pair[ch]) {\n      stack.push(pair[ch]);\n    } else if (stack.pop() !== ch) {\n      return false;\n    }\n  }\n  return stack.length === 0;\n}`,
    optimalSolution: `function isValidBrackets(s) {\n  const pair = { '(': ')', '[': ']', '{': '}' };\n  const stack = [];\n  for (const ch of s) {\n    if (pair[ch]) stack.push(pair[ch]);\n    else if (stack.pop() !== ch) return false;\n  }\n  return stack.length === 0;\n}`,
    testCases: [
      { label: 'Nested mixed', args: ['({[]})'], expected: true },
      { label: 'Crossed order', args: ['([)]'], expected: false },
      { label: 'Sequential pairs', args: ['()[]{}'], expected: true },
      { label: 'Unclosed remainder', args: ['((('], expected: false },
      { label: 'Empty string', args: [''], expected: true },
    ],
  },
  {
    id: 'binary-search',
    title: '03. Lower-Bound Binary Search',
    difficulty: 'Easy',
    category: 'Binary Search',
    points: 110,
    targetComplexity: 'Time O(log n) · Space O(1)',
    prompt:
      'Given a sorted ascending array of distinct integers nums and a target, return its index if found, otherwise -1.',
    examples: [
      { input: 'nums = [-1, 0, 3, 5, 9, 12], target = 9', output: '4' },
      { input: 'nums = [-1, 0, 3, 5, 9, 12], target = 2', output: '-1' },
    ],
    hints: ['Maintain inclusive bounds [lo, hi] with mid = lo + ((hi - lo) >> 1).'],
    functionName: 'binarySearch',
    starterCode: `function binarySearch(nums, target) {\n  let lo = 0;\n  let hi = nums.length - 1;\n  while (lo <= hi) {\n    const mid = lo + ((hi - lo) >> 1);\n    if (nums[mid] === target) return mid;\n    if (nums[mid] < target) lo = mid + 1;\n    else hi = mid - 1;\n  }\n  return -1;\n}`,
    optimalSolution: `function binarySearch(nums, target) {\n  let lo = 0;\n  let hi = nums.length - 1;\n  while (lo <= hi) {\n    const mid = lo + ((hi - lo) >> 1);\n    if (nums[mid] === target) return mid;\n    if (nums[mid] < target) lo = mid + 1;\n    else hi = mid - 1;\n  }\n  return -1;\n}`,
    testCases: [
      { label: 'Hit middle-right', args: [[-1, 0, 3, 5, 9, 12], 9], expected: 4 },
      { label: 'Missing value', args: [[-1, 0, 3, 5, 9, 12], 2], expected: -1 },
      { label: 'First element', args: [[10, 20, 30], 10], expected: 0 },
      { label: 'Empty array', args: [[], 5], expected: -1 },
    ],
  },
  {
    id: 'max-subarray',
    title: '04. Maximum Subarray Sum (Kadane)',
    difficulty: 'Medium',
    category: 'Dynamic Programming',
    points: 150,
    targetComplexity: 'Time O(n) · Space O(1)',
    prompt:
      'Find the contiguous subarray (containing at least one number) within integer array nums which has the largest sum, and return its sum.',
    examples: [
      { input: 'nums = [-2,1,-3,4,-1,2,1,-5,4]', output: '6', explanation: '[4,-1,2,1] sums to 6' },
    ],
    hints: ['At each element x, best ending here = Math.max(x, bestHere + x).'],
    functionName: 'maxSubArray',
    starterCode: `function maxSubArray(nums) {\n  let cur = nums[0];\n  let best = nums[0];\n  for (let i = 1; i < nums.length; i++) {\n    cur = Math.max(nums[i], cur + nums[i]);\n    best = Math.max(best, cur);\n  }\n  return best;\n}`,
    optimalSolution: `function maxSubArray(nums) {\n  let cur = nums[0];\n  let best = nums[0];\n  for (let i = 1; i < nums.length; i++) {\n    cur = Math.max(nums[i], cur + nums[i]);\n    best = Math.max(best, cur);\n  }\n  return best;\n}`,
    testCases: [
      { label: 'Classic mixed array', args: [[-2, 1, -3, 4, -1, 2, 1, -5, 4]], expected: 6 },
      { label: 'All negative', args: [[-8, -3, -6, -2, -5]], expected: -2 },
      { label: 'Single item', args: [[42]], expected: 42 },
      { label: 'Full positive sum', args: [[5, 4, -1, 7, 8]], expected: 23 },
    ],
  },
  {
    id: 'merge-intervals',
    title: '05. Merge Overlapping Intervals',
    difficulty: 'Medium',
    category: 'Sorting & Intervals',
    points: 160,
    targetComplexity: 'Time O(n log n) · Space O(n)',
    prompt:
      'Given an array of intervals [[start, end], ...], merge all overlapping intervals and return non-overlapping intervals sorted by start.',
    examples: [
      { input: '[[1,3],[2,6],[8,10],[15,18]]', output: '[[1,6],[8,10],[15,18]]' },
    ],
    hints: ['Sort intervals by interval[0] ascending, then extend the last merged interval end if overlapping.'],
    functionName: 'mergeIntervals',
    starterCode: `function mergeIntervals(intervals) {\n  if (!intervals.length) return [];\n  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);\n  const out = [[...sorted[0]]];\n  for (let i = 1; i < sorted.length; i++) {\n    const prev = out[out.length - 1];\n    if (sorted[i][0] <= prev[1]) {\n      prev[1] = Math.max(prev[1], sorted[i][1]);\n    } else {\n      out.push([...sorted[i]]);\n    }\n  }\n  return out;\n}`,
    optimalSolution: `function mergeIntervals(intervals) {\n  if (!intervals.length) return [];\n  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);\n  const out = [[...sorted[0]]];\n  for (let i = 1; i < sorted.length; i++) {\n    const prev = out[out.length - 1];\n    if (sorted[i][0] <= prev[1]) prev[1] = Math.max(prev[1], sorted[i][1]);\n    else out.push([...sorted[i]]);\n  }\n  return out;\n}`,
    testCases: [
      { label: 'Standard merge', args: [[[1, 3], [2, 6], [8, 10], [15, 18]]], expected: [[1, 6], [8, 10], [15, 18]] },
      { label: 'Unsorted touching', args: [[[4, 5], [1, 4]]], expected: [[1, 5]] },
      { label: 'Contained sub-interval', args: [[[1, 10], [2, 4], [5, 8]]], expected: [[1, 10]] },
    ],
  },
  {
    id: 'lru-cache',
    title: '06. O(1) LRU Cache Simulator',
    difficulty: 'Medium',
    category: 'Systems Design & Maps',
    points: 180,
    targetComplexity: 'Time O(1) per op · Space O(cap)',
    prompt:
      'Execute a sequence of ["put", k, v] and ["get", k] operations on an LRU cache of given capacity. Return an array of results for every "get" operation (-1 if evicted/missing).',
    examples: [
      { input: 'cap = 2, ops = [["put",1,1],["put",2,2],["get",1],["put",3,3],["get",2]]', output: '[1, -1]' },
    ],
    hints: ['JavaScript Map preserves insertion order; delete and re-insert keys on access/update to mark MRU.'],
    functionName: 'runLruOps',
    starterCode: `function runLruOps(capacity, ops) {\n  const cache = new Map();\n  const results = [];\n  for (const [op, k, v] of ops) {\n    if (op === 'get') {\n      if (!cache.has(k)) {\n        results.push(-1);\n      } else {\n        const val = cache.get(k);\n        cache.delete(k);\n        cache.set(k, val);\n        results.push(val);\n      }\n    } else if (op === 'put') {\n      if (cache.has(k)) cache.delete(k);\n      cache.set(k, v);\n      if (cache.size > capacity) {\n        const oldestKey = cache.keys().next().value;\n        cache.delete(oldestKey);\n      }\n    }\n  }\n  return results;\n}`,
    optimalSolution: `function runLruOps(capacity, ops) {\n  const cache = new Map();\n  const results = [];\n  for (const [op, k, v] of ops) {\n    if (op === 'get') {\n      if (!cache.has(k)) { results.push(-1); }\n      else { const val = cache.get(k); cache.delete(k); cache.set(k, val); results.push(val); }\n    } else if (op === 'put') {\n      if (cache.has(k)) cache.delete(k);\n      cache.set(k, v);\n      if (cache.size > capacity) cache.delete(cache.keys().next().value);\n    }\n  }\n  return results;\n}`,
    testCases: [
      {
        label: 'Evict oldest unused',
        args: [2, [['put', 1, 1], ['put', 2, 2], ['get', 1], ['put', 3, 3], ['get', 2], ['get', 3]]],
        expected: [1, -1, 3],
      },
      {
        label: 'Overwrite key keeps fresh',
        args: [2, [['put', 1, 10], ['put', 2, 20], ['put', 1, 15], ['put', 3, 30], ['get', 2], ['get', 1]]],
        expected: [-1, 15],
      },
    ],
  },
  {
    id: 'top-k-frequent',
    title: '07. Top K Frequent Elements',
    difficulty: 'Medium',
    category: 'Heaps & Buckets',
    points: 160,
    targetComplexity: 'Time O(n log k) · Space O(n)',
    prompt:
      'Given an integer array nums and integer k, return the k most frequent elements ordered from highest frequency to lowest (tie-break by smaller numeric value).',
    examples: [
      { input: 'nums = [1,1,1,2,2,3], k = 2', output: '[1, 2]' },
    ],
    hints: ['Build a frequency Map, then sort entries by [-count, val] and slice k keys.'],
    functionName: 'topKFrequent',
    starterCode: `function topKFrequent(nums, k) {\n  const freq = new Map();\n  for (const n of nums) freq.set(n, (freq.get(n) ?? 0) + 1);\n  return [...freq.entries()]\n    .sort((a, b) => (b[1] - a[1]) || (a[0] - b[0]))\n    .slice(0, k)\n    .map(([val]) => val);\n}`,
    optimalSolution: `function topKFrequent(nums, k) {\n  const freq = new Map();\n  for (const n of nums) freq.set(n, (freq.get(n) ?? 0) + 1);\n  return [...freq.entries()].sort((a, b) => (b[1] - a[1]) || (a[0] - b[0])).slice(0, k).map(([v]) => v);\n}`,
    testCases: [
      { label: 'Standard frequency', args: [[1, 1, 1, 2, 2, 3], 2], expected: [1, 2] },
      { label: 'Single unique', args: [[7], 1], expected: [7] },
      { label: 'Tie break ascending', args: [[5, 3, 5, 3, 9], 2], expected: [3, 5] },
    ],
  },
  {
    id: 'token-bucket-limiter',
    title: '08. API Rate Limiter (Sliding Window)',
    difficulty: 'Medium',
    category: 'Backend & Distributed',
    points: 170,
    targetComplexity: 'Time O(n) · Space O(window)',
    prompt:
      'Given sorted request timestamps (ms), windowMs, and maxRequests per window [t - windowMs + 1, t], return an array of booleans indicating whether each request is allowed (true) or rate-limited HTTP 429 (false). Note: rejected requests do not consume window quota.',
    examples: [
      { input: 'timestamps=[0, 100, 200, 1050], windowMs=1000, maxReq=2', output: '[true, true, false, true]' },
    ],
    hints: ['Use a FIFO queue (pointer index) of accepted timestamps and evict entries < t - windowMs + 1 before checking length < maxRequests.'],
    functionName: 'allowRequests',
    starterCode: `function allowRequests(timestamps, windowMs, maxRequests) {\n  const accepted = [];\n  let head = 0;\n  return timestamps.map((t) => {\n    const cutoff = t - windowMs + 1;\n    while (head < accepted.length && accepted[head] < cutoff) head++;\n    if (accepted.length - head < maxRequests) {\n      accepted.push(t);\n      return true;\n    }\n    return false;\n  });\n}`,
    optimalSolution: `function allowRequests(timestamps, windowMs, maxRequests) {\n  const accepted = [];\n  let head = 0;\n  return timestamps.map((t) => {\n    const cutoff = t - windowMs + 1;\n    while (head < accepted.length && accepted[head] < cutoff) head++;\n    if (accepted.length - head < maxRequests) { accepted.push(t); return true; }\n    return false;\n  });\n}`,
    testCases: [
      { label: 'Burst then window slide', args: [[0, 100, 200, 1050], 1000, 2], expected: [true, true, false, true] },
      { label: 'Exact boundary eviction', args: [[0, 500, 1000], 1000, 2], expected: [true, true, true] },
    ],
  },
  {
    id: 'shortest-grid-bfs',
    title: '09. Shortest Grid Path (BFS)',
    difficulty: 'Medium',
    category: 'Graphs & BFS',
    points: 180,
    targetComplexity: 'Time O(R*C) · Space O(R*C)',
    prompt:
      'Given a 2D binary matrix grid where 0 is walkable and 1 is a wall, return the minimum step count from (0,0) to (R-1,C-1) moving 4-directionally, or -1 if unreachable.',
    examples: [
      { input: '[[0,0,0],[1,1,0],[0,0,0]]', output: '4' },
    ],
    hints: ['Use Breadth-First Search with a visited Set/matrix starting from [0, 0, 0] steps.'],
    functionName: 'shortestPathGrid',
    starterCode: `function shortestPathGrid(grid) {\n  const R = grid.length;\n  const C = grid[0].length;\n  if (grid[0][0] === 1 || grid[R - 1][C - 1] === 1) return -1;\n  if (R === 1 && C === 1) return 0;\n  const seen = Array.from({ length: R }, () => Array(C).fill(false));\n  seen[0][0] = true;\n  const q = [[0, 0, 0]];\n  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];\n  for (let i = 0; i < q.length; i++) {\n    const [r, c, d] = q[i];\n    for (const [dr, dc] of dirs) {\n      const nr = r + dr, nc = c + dc;\n      if (nr >= 0 && nr < R && nc >= 0 && nc < C && grid[nr][nc] === 0 && !seen[nr][nc]) {\n        if (nr === R - 1 && nc === C - 1) return d + 1;\n        seen[nr][nc] = true;\n        q.push([nr, nc, d + 1]);\n      }\n    }\n  }\n  return -1;\n}`,
    optimalSolution: `function shortestPathGrid(grid) {\n  const R = grid.length, C = grid[0].length;\n  if (grid[0][0] === 1 || grid[R - 1][C - 1] === 1) return -1;\n  if (R === 1 && C === 1) return 0;\n  const seen = Array.from({ length: R }, () => Array(C).fill(false));\n  seen[0][0] = true;\n  const q = [[0, 0, 0]];\n  for (let i = 0; i < q.length; i++) {\n    const [r, c, d] = q[i];\n    for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {\n      const nr = r + dr, nc = c + dc;\n      if (nr >= 0 && nr < R && nc >= 0 && nc < C && grid[nr][nc] === 0 && !seen[nr][nc]) {\n        if (nr === R - 1 && nc === C - 1) return d + 1;\n        seen[nr][nc] = true;\n        q.push([nr, nc, d + 1]);\n      }\n    }\n  }\n  return -1;\n}`,
    testCases: [
      { label: 'Detour around wall', args: [[[0, 0, 0], [1, 1, 0], [0, 0, 0]]], expected: 4 },
      { label: 'Blocked target', args: [[[0, 1], [1, 0]]], expected: -1 },
      { label: '1x1 open grid', args: [[[0]]], expected: 0 },
    ],
  },
  {
    id: 'topo-sort-build',
    title: '10. Dependency Build Order (Kahn DAG)',
    difficulty: 'Hard',
    category: 'Graphs & Compilers',
    points: 240,
    targetComplexity: 'Time O(V + E) · Space O(V + E)',
    prompt:
      'Given numTasks (0..n-1) and prerequisites [task, dep] meaning dep must run before task, return a valid deterministic topological build order (breaking ties by smallest task ID first) or [] if a cycle exists.',
    examples: [
      { input: 'n = 4, prereqs = [[1,0],[2,0],[3,1],[3,2]]', output: '[0, 1, 2, 3]' },
    ],
    hints: ['Compute in-degrees; repeatedly pop the smallest zero-indegree node so build order is deterministic.'],
    functionName: 'buildOrder',
    starterCode: `function buildOrder(numTasks, prereqs) {\n  const adj = Array.from({ length: numTasks }, () => []);\n  const indeg = Array(numTasks).fill(0);\n  for (const [task, dep] of prereqs) {\n    adj[dep].push(task);\n    indeg[task]++;\n  }\n  const ready = [];\n  for (let i = 0; i < numTasks; i++) if (indeg[i] === 0) ready.push(i);\n  const order = [];\n  while (ready.length > 0) {\n    ready.sort((a, b) => a - b);\n    const u = ready.shift();\n    order.push(u);\n    for (const v of adj[u]) {\n      indeg[v]--;\n      if (indeg[v] === 0) ready.push(v);\n    }\n  }\n  return order.length === numTasks ? order : [];\n}`,
    optimalSolution: `function buildOrder(numTasks, prereqs) {\n  const adj = Array.from({ length: numTasks }, () => []);\n  const indeg = Array(numTasks).fill(0);\n  for (const [t, d] of prereqs) { adj[d].push(t); indeg[t]++; }\n  const ready = [];\n  for (let i = 0; i < numTasks; i++) if (indeg[i] === 0) ready.push(i);\n  const out = [];\n  while (ready.length) {\n    ready.sort((a, b) => a - b);\n    const u = ready.shift();\n    out.push(u);\n    for (const v of adj[u]) if (--indeg[v] === 0) ready.push(v);\n  }\n  return out.length === numTasks ? out : [];\n}`,
    testCases: [
      { label: 'Diamond DAG', args: [4, [[1, 0], [2, 0], [3, 1], [3, 2]]], expected: [0, 1, 2, 3] },
      { label: 'Cycle detection', args: [2, [[1, 0], [0, 1]]], expected: [] },
      { label: 'Independent nodes', args: [3, []], expected: [0, 1, 2] },
    ],
  },
  {
    id: 'coin-change-dp',
    title: '11. Minimum Coins Change (DP)',
    difficulty: 'Hard',
    category: 'Dynamic Programming',
    points: 220,
    targetComplexity: 'Time O(amount * C) · Space O(amount)',
    prompt:
      'Given coin denominations coins and an integer amount, return the fewest number of coins needed to make up that amount, or -1 if impossible.',
    examples: [
      { input: 'coins = [1, 2, 5], amount = 11', output: '3', explanation: '5 + 5 + 1 = 11' },
    ],
    hints: ['Initialize dp[0..amount] to Infinity with dp[0] = 0, then relax each coin up to amount.'],
    functionName: 'coinChange',
    starterCode: `function coinChange(coins, amount) {\n  const dp = Array(amount + 1).fill(Infinity);\n  dp[0] = 0;\n  for (let a = 1; a <= amount; a++) {\n    for (const c of coins) {\n      if (a - c >= 0) dp[a] = Math.min(dp[a], dp[a - c] + 1);\n    }\n  }\n  return dp[amount] === Infinity ? -1 : dp[amount];\n}`,
    optimalSolution: `function coinChange(coins, amount) {\n  const dp = Array(amount + 1).fill(Infinity);\n  dp[0] = 0;\n  for (let a = 1; a <= amount; a++) {\n    for (const c of coins) if (a >= c) dp[a] = Math.min(dp[a], dp[a - c] + 1);\n  }\n  return dp[amount] === Infinity ? -1 : dp[amount];\n}`,
    testCases: [
      { label: 'Optimal non-greedy', args: [[1, 3, 4], 6], expected: 2 },
      { label: 'Standard USD', args: [[1, 2, 5], 11], expected: 3 },
      { label: 'Impossible amount', args: [[2], 3], expected: -1 },
      { label: 'Zero amount', args: [[1], 0], expected: 0 },
    ],
  },
  {
    id: 'edit-distance',
    title: '12. Levenshtein Edit Distance',
    difficulty: 'Hard',
    category: 'Strings & Compilers',
    points: 260,
    targetComplexity: 'Time O(M * N) · Space O(M * N)',
    prompt:
      'Given two strings word1 and word2, return the minimum number of insert, delete, or replace operations required to convert word1 to word2.',
    examples: [
      { input: 'word1 = "horse", word2 = "ros"', output: '3' },
    ],
    hints: ['Build a 2D DP table where dp[i][j] equals edit distance between prefixes word1[:i] and word2[:j].'],
    functionName: 'minEditDistance',
    starterCode: `function minEditDistance(w1, w2) {\n  const m = w1.length, n = w2.length;\n  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));\n  for (let i = 0; i <= m; i++) dp[i][0] = i;\n  for (let j = 0; j <= n; j++) dp[0][j] = j;\n  for (let i = 1; i <= m; i++) {\n    for (let j = 1; j <= n; j++) {\n      if (w1[i - 1] === w2[j - 1]) dp[i][j] = dp[i - 1][j - 1];\n      else dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);\n    }\n  }\n  return dp[m][n];\n}`,
    optimalSolution: `function minEditDistance(w1, w2) {\n  const m = w1.length, n = w2.length;\n  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));\n  for (let i = 0; i <= m; i++) dp[i][0] = i;\n  for (let j = 0; j <= n; j++) dp[0][j] = j;\n  for (let i = 1; i <= m; i++) {\n    for (let j = 1; j <= n; j++) {\n      dp[i][j] = w1[i - 1] === w2[j - 1]\n        ? dp[i - 1][j - 1]\n        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);\n    }\n  }\n  return dp[m][n];\n}`,
    testCases: [
      { label: 'horse -> ros', args: ['horse', 'ros'], expected: 3 },
      { label: 'intention -> execution', args: ['intention', 'execution'], expected: 5 },
      { label: 'Identical', args: ['proschool', 'proschool'], expected: 0 },
    ],
  },
];

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((item, i) => deepEqual(item, b[i]));
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a as Record<string, unknown>);
    const kb = Object.keys(b as Record<string, unknown>);
    if (ka.length !== kb.length) return false;
    return ka.every((k) =>
      deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])
    );
  }
  return false;
}

export function judgeAlgorithmSolution(problem: ArenaProblem, userCode: string): ArenaJudgeResult {
  const t0 = performance.now();
  let fn: (...args: unknown[]) => unknown;
  try {
    const factory = new Function(
      `"use strict";\n${userCode}\nif (typeof ${problem.functionName} !== 'function') { throw new Error('Expected function ${problem.functionName}(...) to be defined.'); }\nreturn ${problem.functionName};`
    );
    fn = factory() as (...args: unknown[]) => unknown;
  } catch (err) {
    return {
      accepted: false,
      passedCount: 0,
      totalCount: problem.testCases.length,
      durationMs: Number((performance.now() - t0).toFixed(2)),
      compileError: err instanceof Error ? err.message : 'Syntax error in solution',
      outcomes: [],
    };
  }

  const outcomes: ArenaCaseOutcome[] = problem.testCases.map((tc) => {
    try {
      const clonedArgs = structuredClone(tc.args) as unknown[];
      const actual = fn(...clonedArgs);
      const passed = deepEqual(actual, tc.expected);
      return {
        label: tc.label,
        passed,
        expectedStr: JSON.stringify(tc.expected),
        actualStr: actual === undefined ? 'undefined' : JSON.stringify(actual),
      };
    } catch (err) {
      return {
        label: tc.label,
        passed: false,
        expectedStr: JSON.stringify(tc.expected),
        actualStr: 'RUNTIME ERROR',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  });

  const passedCount = outcomes.filter((o) => o.passed).length;
  return {
    accepted: passedCount === problem.testCases.length,
    passedCount,
    totalCount: problem.testCases.length,
    durationMs: Number((performance.now() - t0).toFixed(2)),
    outcomes,
  };
}
