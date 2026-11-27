
"use strict";

// SeminarMate AI — Backend API Configuration
// Production: Render backend
// Local development: FastAPI on port 8000

window.SEMINARMATE_API =
  ["localhost", "127.0.0.1"].includes(window.location.hostname)
    ? "http://127.0.0.1:8000"
    : "https://seminarmate-api.onrender.com";
