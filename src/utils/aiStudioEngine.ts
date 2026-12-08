// Zero-Server Browser-Native AI & Neural Engineering Engine
// Performs real MLP backpropagation, dataset synthesis, scaled dot-product Self-Attention,
// vector cosine similarity, and deterministic PyTorch/Keras/JS export 100% locally in TypeScript.

export type AiDatasetId = 'xor' | 'circle' | 'spiral' | 'linear';
export type ActivationKind = 'tanh' | 'relu' | 'sigmoid';

export interface AiDataPoint {
  x: number;
  y: number;
  label: 0 | 1;
}

export interface MlpLayer {
  weights: number[][]; // [out][in]
  biases: number[]; // [out]
  activation: ActivationKind | 'sigmoid-out';
}

export interface MlpNetwork {
  inputSize: number;
  hiddenSizes: number[];
  activation: ActivationKind;
  learningRate: number;
  epoch: number;
  lossHistory: number[];
  accuracy: number;
  layers: MlpLayer[];
}

export interface MlpExportConfig {
  dataset: AiDatasetId;
  hiddenSizes: number[];
  activation: ActivationKind;
  learningRate: number;
}

export interface SelfAttentionResult {
  tokens: string[];
  dModel: number;
  embeddings: number[][];
  scores: number[][];
  weights: number[][];
  contextualNorms: number[];
}

export interface AiCurriculumModule {
  id: string;
  step: number;
  title: string;
  track: string;
  durationMinutes: number;
  summary: string;
  mathCore: string;
  starterLanguage: 'python' | 'javascript';
  starterCode: string;
  quizQuestion: string;
  quizOptions: string[];
  quizCorrectIndex: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateAiDataset(dataset: AiDatasetId, count = 120, seed = 42): AiDataPoint[] {
  const rand = mulberry32(seed);
  const pts: AiDataPoint[] = [];

  for (let i = 0; i < count; i++) {
    const label: 0 | 1 = i % 2 === 0 ? 1 : 0;
    if (dataset === 'xor') {
      const sameSign = label === 1;
      const qx = rand() > 0.5 ? 1 : -1;
      const qy = sameSign ? qx : -qx;
      const x = qx * (0.2 + rand() * 0.72);
      const y = qy * (0.2 + rand() * 0.72);
      pts.push({ x, y, label });
    } else if (dataset === 'circle') {
      const angle = rand() * Math.PI * 2;
      const radius = label === 1 ? rand() * 0.45 : 0.62 + rand() * 0.32;
      pts.push({
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        label,
      });
    } else if (dataset === 'spiral') {
      const half = Math.floor(count / 2);
      const idx = Math.floor(i / 2);
      const r = (idx / Math.max(1, half)) * 0.88 + 0.08;
      const t = (1.75 * idx) / Math.max(1, half) * 2 * Math.PI + (label === 1 ? 0 : Math.PI);
      const noiseX = (rand() - 0.5) * 0.14;
      const noiseY = (rand() - 0.5) * 0.14;
      pts.push({
        x: Math.max(-1, Math.min(1, r * Math.sin(t) + noiseX)),
        y: Math.max(-1, Math.min(1, r * Math.cos(t) + noiseY)),
        label,
      });
    } else {
      // Linear separable diagonal
      const x = (rand() - 0.5) * 1.8;
      const margin = 0.22 + rand() * 0.6;
      const y = label === 1 ? Math.min(0.95, x + margin) : Math.max(-0.95, x - margin);
      pts.push({ x, y, label });
    }
  }

  return pts;
}

function activate(z: number, kind: ActivationKind | 'sigmoid-out'): number {
  if (kind === 'relu') return z > 0 ? z : 0.01 * z; // Leaky ReLU prevents dead neurons in tiny MLPs
  if (kind === 'tanh') return Math.tanh(z);
  const clamped = Math.max(-18, Math.min(18, z));
  return 1 / (1 + Math.exp(-clamped));
}

function activateDerivative(a: number, z: number, kind: ActivationKind | 'sigmoid-out'): number {
  if (kind === 'relu') return z > 0 ? 1 : 0.01;
  if (kind === 'tanh') return 1 - a * a;
  return a * (1 - a);
}

export function createMlpNetwork(
  hiddenSizes: number[] = [6, 4],
  activation: ActivationKind = 'tanh',
  learningRate = 0.08,
  seed = 1337
): MlpNetwork {
  const rand = mulberry32(seed);
  const safeHidden = hiddenSizes.map((n) => Math.max(2, Math.min(10, Math.round(n))));
  const dims = [2, ...safeHidden, 1];
  const layers: MlpLayer[] = [];

  for (let l = 0; l < dims.length - 1; l++) {
    const inSize = dims[l];
    const outSize = dims[l + 1];
    const scale = Math.sqrt(2 / (inSize + outSize));
    const weights: number[][] = [];
    const biases: number[] = [];
    for (let o = 0; o < outSize; o++) {
      const row: number[] = [];
      for (let i = 0; i < inSize; i++) {
        row.push((rand() * 2 - 1) * scale * 1.4);
      }
      weights.push(row);
      biases.push((rand() * 2 - 1) * 0.15);
    }
    layers.push({
      weights,
      biases,
      activation: l === dims.length - 2 ? 'sigmoid-out' : activation,
    });
  }

  return {
    inputSize: 2,
    hiddenSizes: safeHidden,
    activation,
    learningRate,
    epoch: 0,
    lossHistory: [],
    accuracy: 0.5,
    layers,
  };
}

function forwardPass(layers: MlpLayer[], x: number, y: number) {
  const preActivations: number[][] = [];
  const activations: number[][] = [[x, y]];
  let current = [x, y];

  for (const layer of layers) {
    const zs: number[] = [];
    const as: number[] = [];
    for (let o = 0; o < layer.weights.length; o++) {
      let sum = layer.biases[o];
      const wRow = layer.weights[o];
      for (let i = 0; i < current.length; i++) {
        sum += wRow[i] * current[i];
      }
      zs.push(sum);
      as.push(activate(sum, layer.activation));
    }
    preActivations.push(zs);
    activations.push(as);
    current = as;
  }

  return { preActivations, activations, output: current[0] };
}

export function predictSinglePoint(net: MlpNetwork, x: number, y: number): number {
  return forwardPass(net.layers, x, y).output;
}

export function trainMlpBatch(
  net: MlpNetwork,
  data: AiDataPoint[],
  epochs = 25
): MlpNetwork {
  if (data.length === 0) return net;

  // Deep clone layer arrays so state updates stay pure and immutable
  const layers: MlpLayer[] = net.layers.map((layer) => ({
    activation: layer.activation,
    biases: [...layer.biases],
    weights: layer.weights.map((row) => [...row]),
  }));

  const lossHistory = [...net.lossHistory];
  let accuracy = net.accuracy;
  const lr = net.learningRate;

  for (let ep = 0; ep < epochs; ep++) {
    let totalLoss = 0;
    let correct = 0;

    // Accumulate mini-batch gradients over full dataset for stable smooth convergence
    const gradW = layers.map((l) => l.weights.map((r) => r.map(() => 0)));
    const gradB = layers.map((l) => l.biases.map(() => 0));

    for (let idx = 0; idx < data.length; idx++) {
      const pt = data[idx];
      const { preActivations, activations, output } = forwardPass(layers, pt.x, pt.y);
      const eps = 1e-6;
      const p = Math.max(eps, Math.min(1 - eps, output));
      totalLoss += -(pt.label * Math.log(p) + (1 - pt.label) * Math.log(1 - p));
      if ((p >= 0.5 ? 1 : 0) === pt.label) correct++;

      // Output layer delta for Binary Cross-Entropy + Sigmoid simplifies cleanly to (p - y)
      const numLayers = layers.length;
      const deltas: number[][] = new Array(numLayers);
      deltas[numLayers - 1] = [p - pt.label];

      for (let l = numLayers - 2; l >= 0; l--) {
        const nextLayer = layers[l + 1];
        const nextDeltas = deltas[l + 1];
        const curLayer = layers[l];
        const curActs = activations[l + 1];
        const curZs = preActivations[l];
        const curDelta: number[] = [];

        for (let i = 0; i < curLayer.weights.length; i++) {
          let err = 0;
          for (let j = 0; j < nextLayer.weights.length; j++) {
            err += nextLayer.weights[j][i] * nextDeltas[j];
          }
          curDelta.push(err * activateDerivative(curActs[i], curZs[i], curLayer.activation));
        }
        deltas[l] = curDelta;
      }

      for (let l = 0; l < numLayers; l++) {
        const prevActs = activations[l];
        const dVec = deltas[l];
        for (let o = 0; o < dVec.length; o++) {
          gradB[l][o] += dVec[o];
          for (let i = 0; i < prevActs.length; i++) {
            gradW[l][o][i] += dVec[o] * prevActs[i];
          }
        }
      }
    }

    const scale = lr / data.length;
    for (let l = 0; l < layers.length; l++) {
      for (let o = 0; o < layers[l].weights.length; o++) {
        layers[l].biases[o] -= scale * gradB[l][o];
        for (let i = 0; i < layers[l].weights[o].length; i++) {
          // Gentle L2 regularization + gradient step
          layers[l].weights[o][i] -= scale * (gradW[l][o][i] + 0.002 * layers[l].weights[o][i]);
        }
      }
    }

    const avgLoss = Number((totalLoss / data.length).toFixed(4));
    lossHistory.push(avgLoss);
    accuracy = Number((correct / data.length).toFixed(4));
  }

  return {
    ...net,
    epoch: net.epoch + epochs,
    lossHistory: lossHistory.slice(-160),
    accuracy,
    layers,
  };
}

export function evaluateMlpGrid(net: MlpNetwork, resolution = 28): number[][] {
  const grid: number[][] = [];
  for (let row = 0; row < resolution; row++) {
    const y = 1 - (row / (resolution - 1)) * 2;
    const rowVals: number[] = [];
    for (let col = 0; col < resolution; col++) {
      const x = -1 + (col / (resolution - 1)) * 2;
      rowVals.push(predictSinglePoint(net, x, y));
    }
    grid.push(rowVals);
  }
  return grid;
}

export function exportMlpCode(
  cfg: MlpExportConfig,
  target: 'pytorch' | 'keras' | 'vanilla-js'
): string {
  const actMapPyTorch: Record<ActivationKind, string> = {
    tanh: 'nn.Tanh()',
    relu: 'nn.LeakyReLU(0.01)',
    sigmoid: 'nn.Sigmoid()',
  };
  const h1 = cfg.hiddenSizes[0] ?? 6;
  const h2 = cfg.hiddenSizes[1];

  if (target === 'pytorch') {
    const layerLines = h2
      ? `            nn.Linear(2, ${h1}), ${actMapPyTorch[cfg.activation]},\n            nn.Linear(${h1}, ${h2}), ${actMapPyTorch[cfg.activation]},\n            nn.Linear(${h2}, 1), nn.Sigmoid()`
      : `            nn.Linear(2, ${h1}), ${actMapPyTorch[cfg.activation]},\n            nn.Linear(${h1}, 1), nn.Sigmoid()`;
    return `import torch
import torch.nn as nn

# Zero-Server AI Studio -> PyTorch Export (dataset=${cfg.dataset})
class ProSchoolMLP(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(
${layerLines}
        )

    def forward(self, x):
        return self.net(x)

model = ProSchoolMLP()
optimizer = torch.optim.SGD(model.parameters(), lr=${cfg.learningRate})
criterion = nn.BCELoss()
print("Ready PyTorch MLP params:", sum(p.numel() for p in model.parameters()))`;
  }

  if (target === 'keras') {
    const act = cfg.activation === 'relu' ? 'relu' : cfg.activation;
    const extraLayer = h2 ? `\n    tf.keras.layers.Dense(${h2}, activation="${act}"),` : '';
    return `import tensorflow as tf

# Zero-Server AI Studio -> TensorFlow / Keras Export (dataset=${cfg.dataset})
model = tf.keras.Sequential([
    tf.keras.layers.Input(shape=(2,)),
    tf.keras.layers.Dense(${h1}, activation="${act}"),${extraLayer}
    tf.keras.layers.Dense(1, activation="sigmoid"),
])

model.compile(
    optimizer=tf.keras.optimizers.SGD(learning_rate=${cfg.learningRate}),
    loss="binary_crossentropy",
    metrics=["accuracy"]
)
model.summary()`;
  }

  return `// Standalone Zero-Dependency Browser Neural Forward Pass (dataset=${cfg.dataset})
const activate = (z) => ${cfg.activation === 'tanh' ? 'Math.tanh(z)' : cfg.activation === 'relu' ? '(z > 0 ? z : 0.01 * z)' : '1 / (1 + Math.exp(-z))'};

function predictPoint(x, y, layers) {
  let vec = [x, y];
  for (let l = 0; l < layers.length; l++) {
    const { weights, biases, isOut } = layers[l];
    vec = weights.map((row, o) => {
      const sum = row.reduce((acc, w, i) => acc + w * vec[i], biases[o]);
      return isOut ? 1 / (1 + Math.exp(-sum)) : activate(sum);
    });
  }
  return vec[0];
}

console.log("Browser MLP inference kernel ready (hidden=${cfg.hiddenSizes.join('->')}, lr=${cfg.learningRate})");`;
}

// ---------------------------------------------------------------------------
// Scaled Dot-Product Self-Attention & Embedding Explorer (Zero-Server Math)
// ---------------------------------------------------------------------------
const SEMANTIC_CONCEPT_HINTS: Record<string, number[]> = {
  neural: [0.92, 0.25, 0.85, 0.15, 0.72, 0.4, 0.18, 0.65],
  ai: [0.95, 0.3, 0.88, 0.2, 0.75, 0.44, 0.22, 0.68],
  model: [0.85, 0.2, 0.79, 0.28, 0.81, 0.38, 0.25, 0.6],
  attention: [0.88, 0.45, 0.91, 0.18, 0.69, 0.55, 0.3, 0.72],
  transformer: [0.91, 0.41, 0.94, 0.16, 0.76, 0.51, 0.28, 0.75],
  browser: [0.22, 0.92, 0.35, 0.78, 0.19, 0.84, 0.61, 0.29],
  client: [0.18, 0.89, 0.31, 0.82, 0.24, 0.79, 0.58, 0.25],
  zero: [0.35, 0.65, 0.28, 0.91, 0.42, 0.66, 0.74, 0.31],
  p2p: [0.15, 0.84, 0.22, 0.88, 0.31, 0.92, 0.77, 0.19],
  code: [0.58, 0.71, 0.62, 0.54, 0.89, 0.61, 0.49, 0.82],
  rust: [0.49, 0.68, 0.55, 0.49, 0.94, 0.59, 0.45, 0.79],
  python: [0.76, 0.52, 0.74, 0.42, 0.91, 0.49, 0.36, 0.84],
};

function embedToken(token: string, pos: number): number[] {
  const clean = token.toLowerCase().replace(/[^a-z0-9]/g, '');
  const dModel = 8;
  const hint = SEMANTIC_CONCEPT_HINTS[clean];
  const vec: number[] = [];

  for (let d = 0; d < dModel; d++) {
    let base = hint ? hint[d] : 0;
    if (!hint) {
      let hash = 2166136261 + d * 131;
      for (let i = 0; i < clean.length; i++) {
        hash ^= clean.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      base = ((hash >>> 0) % 1000) / 1000;
    }
    // Sinusoidal positional encoding nudge
    const pe = d % 2 === 0 ? Math.sin(pos / Math.pow(10, d / dModel)) : Math.cos(pos / Math.pow(10, d / dModel));
    vec.push(Number((base * 0.85 + pe * 0.15).toFixed(3)));
  }
  return vec;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : Number((dot / denom).toFixed(4));
}

export function computeSelfAttentionMatrix(rawTokens: string[]): SelfAttentionResult {
  const tokens = rawTokens
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 10);
  const safeTokens = tokens.length > 0 ? tokens : ['Neural', 'Attention', 'Runs', 'In', 'Browser'];
  const dModel = 8;
  const embeddings = safeTokens.map((tok, idx) => embedToken(tok, idx));
  const invSqrtD = 1 / Math.sqrt(dModel);

  const scores: number[][] = [];
  const weights: number[][] = [];

  for (let i = 0; i < safeTokens.length; i++) {
    const rowScores: number[] = [];
    for (let j = 0; j < safeTokens.length; j++) {
      let dot = 0;
      for (let d = 0; d < dModel; d++) {
        dot += embeddings[i][d] * embeddings[j][d];
      }
      rowScores.push(Number((dot * invSqrtD).toFixed(3)));
    }
    scores.push(rowScores);

    const maxScore = Math.max(...rowScores);
    const exps = rowScores.map((s) => Math.exp(s - maxScore));
    const sumExp = exps.reduce((a, b) => a + b, 0);
    weights.push(exps.map((e) => Number((e / sumExp).toFixed(4))));
  }

  const contextualNorms = weights.map((wRow, i) => {
    let normSq = 0;
    for (let d = 0; d < dModel; d++) {
      let ctxD = 0;
      for (let j = 0; j < safeTokens.length; j++) {
        ctxD += wRow[j] * embeddings[j][d];
      }
      normSq += ctxD * ctxD;
    }
    void i;
    return Number(Math.sqrt(normSq).toFixed(3));
  });

  return {
    tokens: safeTokens,
    dModel,
    embeddings,
    scores,
    weights,
    contextualNorms,
  };
}

// ---------------------------------------------------------------------------
// Interactive AI Engineering Curriculum (0 -> Pro, Browser-Runnable)
// ---------------------------------------------------------------------------
export const AI_CURRICULUM_MODULES: AiCurriculumModule[] = [
  {
    id: 'ai-perceptron-linear',
    step: 1,
    title: 'Perceptron, Dot Products & Activation Functions',
    track: 'Foundations',
    durationMinutes: 12,
    summary: 'Learn how artificial neurons compute weighted dot products w·x + b and apply non-linear activations.',
    mathCore: 'y = sigma(sum(w_i * x_i) + b)  |  Non-linearity breaks linear hyperplanes',
    starterLanguage: 'python',
    starterCode: `w1 = 0.8
w2 = -0.5
b = 0.1
x1 = 1.0
x2 = 0.4
z = w1 * x1 + w2 * x2 + b
print("Linear z =", z)`,
    quizQuestion: 'Why do neural networks require non-linear activations like ReLU or Tanh?',
    quizOptions: [
      'Without non-linearities, stacked linear layers collapse into a single linear transformation',
      'They reduce GPU RAM bandwidth to zero bytes',
      'They convert floating point tensors into SQL queries',
      'They disable gradient updates during training',
    ],
    quizCorrectIndex: 0,
  },
  {
    id: 'ai-backprop-chain-rule',
    step: 2,
    title: 'Backpropagation & Gradient Descent from Scratch',
    track: 'Optimization',
    durationMinutes: 16,
    summary: 'Compute loss gradients layer-by-layer using the multivariable chain rule without any ML framework.',
    mathCore: 'dL/dW = delta_out * a_prev^T  |  W <- W - eta * dL/dW',
    starterLanguage: 'javascript',
    starterCode: `let w = 0.2;
const x = 2.0, target = 1.0, lr = 0.1;
for (let step = 1; step <= 4; step++) {
  const pred = w * x;
  const err = pred - target;
  w = w - lr * (2 * err * x) / 2;
  console.log("Step", step, "w =", Number(w.toFixed(4)), "pred =", Number((w * x).toFixed(4)));
}`,
    quizQuestion: 'What happens if the learning rate eta is much larger than optimal?',
    quizOptions: [
      'Gradient steps overshoot the minimum and loss oscillates or diverges',
      'The model automatically converts from PyTorch to ONNX',
      'Weights freeze permanently at zero',
      'The dataset doubles in size',
    ],
    quizCorrectIndex: 0,
  },
  {
    id: 'ai-cnn-kernels',
    step: 3,
    title: 'Convolutional Kernels & Spatial Feature Maps',
    track: 'Computer Vision',
    durationMinutes: 15,
    summary: 'Understand how 3x3 sliding Sobel and edge kernels extract translation-invariant image features.',
    mathCore: '(I * K)[i,j] = sum_m sum_n I[i+m, j+n] * K[m, n]',
    starterLanguage: 'javascript',
    starterCode: `const patch = [10, 10, 200, 10, 10, 200, 10, 10, 200];
const sobelX = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
let edgeStrength = 0;
for (let i = 0; i < 9; i++) edgeStrength += patch[i] * sobelX[i];
console.log("Vertical edge activation =", edgeStrength);`,
    quizQuestion: 'Why do CNNs share kernel weights across spatial coordinates instead of using dense layers?',
    quizOptions: [
      'Weight sharing drastically cuts parameter count and detects features anywhere in an image',
      'To forbid padding on image boundaries',
      'To force RGB channels into ASCII text',
      'To avoid multiplying floating point numbers',
    ],
    quizCorrectIndex: 0,
  },
  {
    id: 'ai-transformer-attention',
    step: 4,
    title: 'Scaled Dot-Product Self-Attention & Transformers',
    track: 'LLM Architecture',
    durationMinutes: 20,
    summary: 'Implement Q, K, V projections and softmax weighting that allow tokens to attend across context windows.',
    mathCore: 'Attention(Q,K,V) = softmax((Q * K^T) / sqrt(d_k)) * V',
    starterLanguage: 'javascript',
    starterCode: `const scores = [2.4, 0.8, 0.2];
const maxS = Math.max(...scores);
const exps = scores.map((s) => Math.exp(s - maxS));
const sum = exps.reduce((a, b) => a + b, 0);
console.log("Softmax attention weights:", exps.map((e) => Number((e / sum).toFixed(3))));`,
    quizQuestion: 'Why does Transformer attention divide Q·K^T by sqrt(d_k) before softmax?',
    quizOptions: [
      'To prevent large dot products from pushing softmax into regions with vanishing gradients',
      'To double the vocabulary byte-pair size',
      'To replace matrix multiplication with sorting',
      'To drop positional encodings completely',
    ],
    quizCorrectIndex: 0,
  },
  {
    id: 'ai-vector-rag',
    step: 5,
    title: 'Vector Embeddings, Cosine Search & Local RAG',
    track: 'Retrieval AI',
    durationMinutes: 14,
    summary: 'Index high-dimensional document chunks and retrieve nearest semantic neighbors via cosine similarity.',
    mathCore: 'cos(theta) = (A · B) / (||A|| * ||B||)',
    starterLanguage: 'javascript',
    starterCode: `const q = [0.9, 0.1, 0.8];
const doc = [0.85, 0.15, 0.78];
let dot = 0, na = 0, nb = 0;
for (let i = 0; i < q.length; i++) { dot += q[i]*doc[i]; na += q[i]*q[i]; nb += doc[i]*doc[i]; }
console.log("Cosine similarity =", Number((dot / (Math.sqrt(na)*Math.sqrt(nb))).toFixed(4)));`,
    quizQuestion: 'Why is cosine similarity commonly preferred over Euclidean distance for normalized text embeddings?',
    quizOptions: [
      'It measures semantic directional alignment invariant to vector magnitude',
      'It only works on 1-bit integer arrays',
      'It requires an external cloud Postgres server',
      'It guarantees zero hash collisions',
    ],
    quizCorrectIndex: 0,
  },
  {
    id: 'ai-quantization-edge',
    step: 6,
    title: 'INT8 / INT4 Quantization & Browser WebGPU/WASM AI',
    track: 'Edge Inference',
    durationMinutes: 18,
    summary: 'Compress FP32 neural weights to INT8 symmetric tensors so models run locally on client hardware at zero cost.',
    mathCore: 'q = clamp(round(x / scale), -127, 127),  scale = max(|x|) / 127',
    starterLanguage: 'javascript',
    starterCode: `const weights = [-0.84, 0.12, 0.95, -0.33];
const scale = Math.max(...weights.map(Math.abs)) / 127;
const qWeights = weights.map((w) => Math.round(w / scale));
console.log("INT8 quantized:", qWeights, "scale =", Number(scale.toFixed(5)));`,
    quizQuestion: 'What is the primary benefit of symmetric INT8 weight quantization for client-side AI?',
    quizOptions: [
      'Up to 4x lower memory footprint and faster SIMD/WebGPU inference with minimal accuracy loss',
      'Increases FP32 precision from 32 bits to 128 bits',
      'Eliminates the need for bias vectors',
      'Forces every client request through a paid cloud GPU',
    ],
    quizCorrectIndex: 0,
  },
];
