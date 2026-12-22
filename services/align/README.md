# hallovn-align

Dịch vụ nội bộ: nhận audio + chữ của bài học, trả giờ chính xác của từng từ (CTC forced alignment, model `oliverguhr/wav2vec2-base-german-cv9`, giấy phép MIT). App gọi từ `src/lib/lesson-align.ts`; dịch vụ tắt thì bài giữ giờ của Whisper / YouTube.

Chạy trên VPS, cùng mạng `coolify` với app, không mở cổng ra ngoài. Không tự deploy theo `main`: sửa file ở đây thì dựng lại bằng tay.

```sh
scp services/align/{Dockerfile,align.py,server.py} oracle:hallovn-align/
ssh oracle 'cd ~/hallovn-align && docker build -t hallovn-align:latest .'
# ~/hallovn-align/env chứa ALIGN_KEY=… (chmod 600), trùng với ALIGN_KEY của app trong Coolify
ssh oracle 'docker rm -f hallovn-align; docker run -d --name hallovn-align --network coolify --restart unless-stopped \
  --memory 3g --cpus 1 --cpu-shares 256 --log-opt max-size=5m --env-file ~/hallovn-align/env hallovn-align:latest'
```

App cần `ALIGN_URL=http://hallovn-align:8080`, `ALIGN_KEY`, và `hallovn-align` trong `NO_PROXY` (app ra ngoài qua proxy WARP).

Tốc độ đo trên VPS (Neoverse-N1): ~35–40 phút cho 1 giờ audio, RAM ~0,8 GB. Dùng 2 luồng chỉ nhanh hơn 7% nên để 1, chừa nhân kia cho app.

Trạng thái từng bài nằm ở bảng `lesson_align`. Muốn canh lại 1 bài: `DELETE FROM lesson_align WHERE lesson_id = …`.
