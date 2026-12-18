# 像素海港吊机叠叠乐 · Pixel Crane: Harbor Stacker

一款纯前端、零依赖、支持原生手柄震动的休闲像素风“码货”叠叠乐小游戏。  
A lightweight, zero-dependency, pixel-art casual container stacking game with native Gamepad API & dual-rumble support.

## 玩法模式 / Modes
- **禅意模式 (ZEN)**：无生命限制，失误落水不会结束游戏，箱体保留最小宽度，每 2 次连续 Perfect 还能加宽箱体。一路从夕阳海港码到外太空！
- **街机模式 (ARCADE)**：3 颗心挑战，错位部分会实时切割掉落，每 3 次连续 Perfect 奖励加宽箱体。

## 操作方式 / Controls
| 操作 | 手柄 (Gamepad) | 键盘 / 鼠标 (Keyboard / Mouse) |
| :--- | :--- | :--- |
| 松钩 / 确认 | `A` / `B` / `RB` / `RT` | `Space` / `Enter` / 鼠标点击 |
| 微调吊车位置 | 左摇杆 / 十字键 | `←` `→` 或 `A` `D` |
| 切换模式 | 上下方向键 / 摇杆 | `↑` `↓` 或 `W` `S` |
| 暂停 / 继续 | `Start` (`Options`) | `P` / `Esc` |
| 静音切换 | `Y` (`Triangle`) | `M` |
| 重开 | `Select` (`Back`) | `R` |

## 本地运行 / Run Locally
```bash
python3 -m http.server 8765
```
然后浏览器打开 `http://localhost:8765` 即可直接连接手柄游玩。

## 部署到 GitHub Pages
1. 将本仓库推送到 GitHub。
2. 打开仓库 **Settings > Pages**。
3. **Source** 选择 `Deploy from a branch`，分支选 `main`、目录选 `/ (root)`，保存后即可获得可分享的在线游玩链接。
