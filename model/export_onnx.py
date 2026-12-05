"""best.pt -> rec_fp32.onnx -> rec.onnx (dynamic int8 for LSTM/MatMul), parity check vs PyTorch."""
import sys, os, json, numpy as np, torch, onnxruntime as ort
sys.path.insert(0, '/home/claude/uge/model/train'); from net import CRNN
from onnxruntime.quantization import quantize_dynamic, QuantType
MD = '/home/claude/uge/model'; OUT = '/home/claude/uge/app/public/models'
ck = sys.argv[1] if len(sys.argv) > 1 else f'{MD}/ckpt/best.pt'
chars = json.load(open(f'{MD}/charset.json', encoding='utf8'))['chars']
m = CRNN(len(chars) + 1); s = torch.load(ck, weights_only=False); m.load_state_dict(s['model']); m.eval()
x = torch.zeros(1, 1, 64, 256)
torch.onnx.export(m, x, f'{MD}/rec_fp32.onnx', input_names=['image'], output_names=['logits'], opset_version=17,
                  dynamic_axes={'image': {3: 'W'}, 'logits': {0: 'T'}}, dynamo=False)
quantize_dynamic(f'{MD}/rec_fp32.onnx', f'{OUT}/rec.onnx', weight_type=QuantType.QInt8, op_types_to_quantize=['LSTM', 'MatMul', 'Gemm'])
import pickle
val = pickle.load(open(f'{MD}/ckpt/val.pkl', 'rb'))[:20]
s32 = ort.InferenceSession(f'{MD}/rec_fp32.onnx'); s8 = ort.InferenceSession(f'{OUT}/rec.onnx')
d32 = d8 = 0; agree = 0
for img, _ in val:
    W = (img.shape[1] + 31) // 32 * 32; a = np.zeros((1, 1, 64, W), np.float32); a[0, 0, :, :img.shape[1]] = img / 255
    with torch.no_grad(): t = m(torch.from_numpy(a)).numpy()
    o32 = s32.run(None, {'image': a})[0]; o8 = s8.run(None, {'image': a})[0]
    d32 = max(d32, float(np.abs(t - o32).max())); d8 = max(d8, float(np.abs(t - o8).max()))
    agree += float((t.argmax(-1) == o8.argmax(-1)).mean())
print(f'step {s.get("step")} parity: fp32 max|diff| {d32:.2e}; int8 max|diff| {d8:.3f}; int8 argmax agreement {agree/len(val):.4f}; size {os.path.getsize(OUT + "/rec.onnx")/1e6:.2f} MB')
