import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeBitTimingProtocol,
  buildMerkleTree,
  compileExprToWasmBytes,
  createInitialClusterState,
  encodeSignedLEB128,
  encodeUnsignedLEB128,
  getMerkleProof,
  performClusterLocalWrite,
  sha256HexSync,
  syncClusterReplicas,
  verifyMerkleProof,
} from './frontierLabEngine';

test('LEB128 encoders produce valid multi-byte signed and unsigned representations', () => {
  assert.deepEqual(encodeUnsignedLEB128(624485), [0xe5, 0x8e, 0x26]);
  assert.deepEqual(encodeSignedLEB128(-123456), [0xc0, 0xbb, 0x78]);
});

test('WASM compiler emits valid WebAssembly binary executed natively via WebAssembly.instantiate', async () => {
  const compiled = compileExprToWasmBytes('(a + b) * 3 - 5');
  assert.equal(compiled.success, true);
  assert.equal(compiled.bytes[0], 0x00);
  assert.equal(compiled.bytes[1], 0x61); // 'a'
  assert.equal(compiled.bytes[2], 0x73); // 's'
  assert.equal(compiled.bytes[3], 0x6d); // 'm'

  const instanceResult = await WebAssembly.instantiate(compiled.bytes.slice().buffer);
  const compute = instanceResult.instance.exports.compute as (a: number, b: number) => number;
  assert.equal(compute(4, 6), 25); // (4+6)*3 - 5 = 25
  assert.equal(compute(10, -2), 19);
});

test('FIPS 180-4 SHA-256 matches official NIST test vector and Merkle proof verifies/detects tampering', () => {
  assert.equal(
    sha256HexSync('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );

  const chunks = ['block-0:init', 'block-1:txA', 'block-2:txB', 'block-3:commit'];
  const tree = buildMerkleTree(chunks);
  assert.equal(tree.leafHashes.length, 4);

  const proof = getMerkleProof(chunks, 2);
  const validCheck = verifyMerkleProof('block-2:txB', proof, tree.root);
  assert.equal(validCheck.valid, true);

  const tamperedCheck = verifyMerkleProof('block-2:TAMPERED', proof, tree.root);
  assert.equal(tamperedCheck.valid, false);
});

test('Hardware logic timing analyzer builds UART 8N1, SPI Mode 0, and I2C frames', () => {
  const uart = analyzeBitTimingProtocol('UART', 'A');
  assert.equal(uart.cycles.length, 10); // 1 start + 8 data + 1 stop
  assert.equal(uart.frames[0].hexByte, '0x41');

  const spi = analyzeBitTimingProtocol('SPI', 'Z');
  assert.equal(spi.frames[0].hexByte, '0x5A');

  const i2c = analyzeBitTimingProtocol('I2C', 'OK');
  assert.equal(i2c.cycles[0].phase, 'START');
  assert.equal(i2c.cycles[i2c.cycles.length - 1].phase, 'STOP');
});

test('CRDT Vector Clock cluster tracks concurrency and merges deterministically', () => {
  let cluster = createInitialClusterState();
  cluster = performClusterLocalWrite(cluster, 'Node-A', 'title', 'Draft Alpha');
  cluster = performClusterLocalWrite(cluster, 'Node-B', 'title', 'Draft Beta');

  const { nextCluster, relation } = syncClusterReplicas(cluster, 'Node-A', 'Node-B');
  assert.equal(relation, 'concurrent');
  assert.equal(nextCluster['Node-B'].clock['Node-A'], 2);
  assert.equal(nextCluster['Node-B'].clock['Node-B'], 1);
  // Node-B tie-break ('Node-B' > 'Node-A' at equal Lamport=2)
  assert.equal(nextCluster['Node-B'].entries.title.value, 'Draft Beta');
});
