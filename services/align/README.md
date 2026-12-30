# hallovn-align

Dịch vụ nội bộ: nhận audio + chữ của bài học, trả giờ chính xác của từng từ (CTC forced alignment, model [Cohere Transcribe 2 Nano](https://huggingface.co/CohereLabs/cohere-transcribe-2.0-nano), giấy phép Apache 2.0; trước 2026-12-30 là wav2vec2 tiếng Đức, ảnh cũ còn trên VPS: `hallovn-align:wav2vec2`). App gọi từ `src/lib/lesson-align.ts`; dịch vụ tắt thì bài giữ giờ của Whisper / YouTube.

Chạy trên VPS, cùng mạng `coolify` với app, không mở cổng ra ngoài. Không tự deploy theo `main`: sửa file ở đây thì dựng lại bằng tay.

```sh
scp services/align/{Dockerfile,align.py,server.py} oracle:hallovn-align/
ssh oracle 'cd ~/hallovn-align && docker build -t hallovn-align:latest .'
# ~/hallovn-align/env chứa ALIGN_KEY=… (chmod 600), trùng với ALIGN_KEY của app trong Coolify
ssh oracle 'docker rm -f hallovn-align; docker run -d --name hallovn-align --network coolify --restart unless-stopped \
  --memory 4g --cpus 1 --cpu-shares 256 --log-opt max-size=5m --env-file ~/hallovn-align/env hallovn-align:latest'
```

App cần `ALIGN_URL=http://hallovn-align:8080`, `ALIGN_KEY`, và `hallovn-align` trong `NO_PROXY` (app ra ngoài qua proxy WARP).

Cùng model đó còn chép lời (`{"transcribe": true}`): một "tai" độc lập để đối chiếu phụ đề của bài mới (`src/lib/lesson-polish.ts`).

Tốc độ đo trên VPS (Neoverse-N1, 1 nhân): canh chữ ~21 phút, chép lời ~42 phút cho 1 giờ audio. RAM đỉnh 2,6 GB khi canh, 3,8 GB khi chép (giới hạn 4 GB); đọc từng khối 5 phút.

Quay về bản wav2vec2: `docker rm -f hallovn-align && docker rename hallovn-align-wav2vec2 hallovn-align && docker update --restart unless-stopped hallovn-align && docker start hallovn-align` (code cũ: `~/hallovn-align-wav2vec2` trên VPS).

Trạng thái từng bài nằm ở bảng `lesson_align`. Muốn canh lại 1 bài: `DELETE FROM lesson_align WHERE lesson_id = …`.
