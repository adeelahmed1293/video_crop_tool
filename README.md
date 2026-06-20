# 🎬 Video Crop Tool

A full-stack web application for **bulk video cropping** — upload multiple videos, define crop regions, and export them all in one click.

---

## 🚀 Tech Stack

| Layer    | Technology                          |
|----------|-------------------------------------|
| Frontend | Next.js 14 (App Router), TypeScript |
| Backend  | Node.js, Express, TypeScript        |
| Video    | FFmpeg                              |

---

## 📁 Project Structure

```
video-crop-tool/
├── frontend/          # Next.js app (UI, state management)
│   ├── app/           # App Router pages & layouts
│   ├── components/    # Reusable React components
│   ├── store/         # Global state (Zustand / Context)
│   └── lib/           # Utility helpers
│
├── backend/           # Express API server
│   ├── src/
│   │   └── routes/    # upload, export, download endpoints
│   ├── uploads/       # Temporary uploaded videos (git-ignored)
│   ├── outputs/       # Processed/cropped videos (git-ignored)
│   └── thumbnails/    # Video thumbnails (git-ignored)
│
└── package.json       # Root scripts
```

---

## ⚙️ Getting Started

### Prerequisites

- **Node.js** ≥ 18
- **FFmpeg** installed and available on your `PATH`
  - Windows: [https://ffmpeg.org/download.html](https://ffmpeg.org/download.html)
  - macOS: `brew install ffmpeg`
  - Linux: `sudo apt install ffmpeg`

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/adeelahmed1293/video_crop_tool.git
cd video_crop_tool

# 2. Install all dependencies (frontend + backend)
npm run install:all
```

### Running in Development

Open **two terminals**:

```bash
# Terminal 1 – Backend (Express API)
npm run dev:backend

# Terminal 2 – Frontend (Next.js)
npm run dev:frontend
```

- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend API: [http://localhost:5000](http://localhost:5000) *(or as configured)*

---

## 📡 API Endpoints

| Method | Endpoint              | Description                        |
|--------|-----------------------|------------------------------------|
| POST   | `/api/upload`         | Upload one or more video files     |
| POST   | `/api/export`         | Crop videos with given parameters  |
| GET    | `/api/download/:id`   | Download a processed video         |

---

## 📝 License

ISC © [adeelahmed1293](https://github.com/adeelahmed1293)
