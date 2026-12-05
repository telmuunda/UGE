import torch, torch.nn as nn
def cbr(i, o, k=3, s=1, p=1):
    return nn.Sequential(nn.Conv2d(i, o, k, s, p, bias=False), nn.BatchNorm2d(o), nn.ReLU(inplace=True))
class CRNN(nn.Module):
    def __init__(self, nclass, c=(24, 48, 96, 96, 144, 144), hid=128):
        super().__init__()
        self.cnn = nn.Sequential(
            cbr(1, c[0]), nn.MaxPool2d(2, 2),            # 32 x W/2
            cbr(c[0], c[1]), nn.MaxPool2d(2, 2),         # 16 x W/4
            cbr(c[1], c[2]), cbr(c[2], c[3]), nn.MaxPool2d((2, 1), (2, 1)),  # 8
            cbr(c[3], c[4]), cbr(c[4], c[5]), nn.MaxPool2d((2, 1), (2, 1)),  # 4
            cbr(c[5], 192, k=(4, 1), p=0),               # 1 x W/4
        )
        self.rnn = nn.LSTM(192, hid, num_layers=2, bidirectional=True, dropout=0.1)
        self.fc = nn.Linear(2 * hid, nclass)
    def forward(self, x):            # x [B,1,64,W]
        f = self.cnn(x).squeeze(2)   # [B,C,T]
        f = f.permute(2, 0, 1)       # [T,B,C]
        f, _ = self.rnn(f)
        return self.fc(f)            # [T,B,nclass] logits
