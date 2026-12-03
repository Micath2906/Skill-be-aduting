/**
 * 9:16 Editorial Pocket Poster Generator (1080x1920 = 2x Retina scale of 540x960)
 * Warm cream #FFFDF7, crisp Vietnamese typography, vector icons, zero overflow, real QR code.
 */
(function (global) {
  "use strict";

  const W = 1080;
  const H = 1920;

  const THEME = {
    bg: "#FFFDF7",
    card: "#FFFFFF",
    soft: "#F6F0E4",
    ink: "#16181D",
    muted: "#5A606D",
    border: "#E3DAC8",
    accent: "#D94E1F",
    safe: "#0F766E",
    warn: "#B45309",
    danger: "#DC2626"
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth) {
    const words = String(text || "").trim().split(/\s+/);
    const lines = [];
    let current = "";
    for (const word of words) {
      const test = current ? current + " " + word : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function drawVectorIcon(ctx, topic, cx, cy, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (topic === "rent") {
      // House icon
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy + 2);
      ctx.lineTo(cx, cy - 22);
      ctx.lineTo(cx + 24, cy + 2);
      ctx.stroke();
      ctx.strokeRect(cx - 16, cy + 2, 32, 22);
    } else if (topic === "job") {
      // Briefcase icon
      ctx.strokeRect(cx - 22, cy - 10, 44, 30);
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 10);
      ctx.lineTo(cx - 10, cy - 18);
      ctx.lineTo(cx + 10, cy - 18);
      ctx.lineTo(cx + 10, cy - 10);
      ctx.stroke();
    } else if (topic === "firstaid") {
      // Medical cross
      ctx.fillRect(cx - 7, cy - 20, 14, 40);
      ctx.fillRect(cx - 20, cy - 7, 40, 14);
    } else if (topic === "budget") {
      // Wallet / coin stack
      ctx.strokeRect(cx - 22, cy - 14, 44, 30);
      ctx.beginPath();
      ctx.arc(cx + 8, cy + 1, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Shield check
      ctx.beginPath();
      ctx.moveTo(cx, cy - 24);
      ctx.lineTo(cx + 20, cy - 16);
      ctx.lineTo(cx + 18, cy + 4);
      ctx.quadraticCurveTo(cx, cy + 22, cx, cy + 24);
      ctx.quadraticCurveTo(cx, cy + 22, cx - 18, cy + 4);
      ctx.lineTo(cx - 20, cy - 16);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy + 1);
      ctx.lineTo(cx - 2, cy + 8);
      ctx.lineTo(cx + 10, cy - 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawQRCode(ctx, url, x, y, size) {
    const matrix = global.QRGenerator.generateMatrix(url);
    const count = matrix.length;
    const quiet = 2;
    const cell = size / (count + quiet * 2);

    ctx.save();
    roundRect(ctx, x - 12, y - 12, size + 24, size + 24, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = THEME.border;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = THEME.ink;
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (matrix[r][c]) {
          const px = x + (c + quiet) * cell;
          const py = y + (r + quiet) * cell;
          ctx.fillRect(Math.floor(px), Math.floor(py), Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
    ctx.restore();
  }

  function renderPoster(canvas, data) {
    const ctx = canvas.getContext("2d");
    canvas.width = W;
    canvas.height = H;

    // 1. Warm Cream Background
    ctx.fillStyle = THEME.bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle editorial outer frame
    roundRect(ctx, 36, 36, W - 72, H - 72, 36);
    ctx.strokeStyle = THEME.border;
    ctx.lineWidth = 3;
    ctx.stroke();

    // 2. Top Editorial Header
    const badgeColor =
      data.riskLevel === "danger"
        ? THEME.danger
        : data.riskLevel === "warn"
        ? THEME.warn
        : THEME.safe;

    // Brand pill
    roundRect(ctx, 76, 84, 410, 56, 28);
    ctx.fillStyle = THEME.soft;
    ctx.fill();
    ctx.fillStyle = THEME.ink;
    ctx.font = '700 24px "Be Vietnam Pro", sans-serif';
    ctx.fillText("LÁ CHẮN SINH TỒN 18+", 106, 120);

    // Risk badge top-right
    const riskText = data.riskLabel || "CẨM NANG 1 CHẠM";
    ctx.font = '800 22px "Be Vietnam Pro", sans-serif';
    const riskW = Math.min(460, ctx.measureText(riskText).width + 56);
    roundRect(ctx, W - 76 - riskW, 84, riskW, 56, 28);
    ctx.fillStyle = badgeColor;
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(riskText, W - 76 - riskW + 28, 120);

    // 3. Category Icon + Title
    roundRect(ctx, 76, 178, 92, 92, 24);
    ctx.fillStyle = "#FFF1EB";
    ctx.fill();
    drawVectorIcon(ctx, data.topic || "general", 122, 224, THEME.accent);

    ctx.fillStyle = THEME.ink;
    ctx.font = '800 46px "Be Vietnam Pro", sans-serif';
    const titleLines = wrapLines(ctx, data.title || "Cẩm nang Sinh tồn", W - 280).slice(0, 2);
    let ty = 216;
    for (const line of titleLines) {
      ctx.fillText(line, 192, ty);
      ty += 56;
    }

    // Summary
    ctx.fillStyle = THEME.muted;
    ctx.font = '500 28px "Be Vietnam Pro", sans-serif';
    const sumLines = wrapLines(ctx, data.summary || "", W - 152).slice(0, 2);
    let sy = 325;
    for (const line of sumLines) {
      ctx.fillText(line, 76, sy);
      sy += 38;
    }

    // Divider
    ctx.strokeStyle = THEME.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(76, 412);
    ctx.lineTo(W - 76, 412);
    ctx.stroke();

    // 4. Main Content Card: Key Points
    let curY = 446;
    const cardW = W - 152;

    const points = (data.points || []).slice(0, 4);
    const actions = (data.actions || []).slice(0, 4);

    // Section 1: Điểm cần nhớ
    ctx.fillStyle = THEME.accent;
    ctx.font = '800 24px "Be Vietnam Pro", sans-serif';
    ctx.fillText("ĐIỂM TRỌNG TÂM / CỜ ĐỎ", 76, curY + 24);
    curY += 46;

    roundRect(ctx, 76, curY, cardW, 470, 26);
    ctx.fillStyle = THEME.card;
    ctx.fill();
    ctx.strokeStyle = THEME.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    let py = curY + 50;
    ctx.font = '500 28px "Be Vietnam Pro", sans-serif';
    for (let i = 0; i < points.length; i++) {
      if (py > curY + 425) break;
      ctx.fillStyle = badgeColor;
      ctx.beginPath();
      ctx.arc(114, py - 9, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = THEME.ink;
      const lines = wrapLines(ctx, points[i], cardW - 100).slice(0, 2);
      for (const l of lines) {
        ctx.fillText(l, 140, py);
        py += 40;
      }
      py += 16;
    }

    curY += 508;

    // Section 2: Checklist hành động
    ctx.fillStyle = THEME.safe;
    ctx.font = '800 24px "Be Vietnam Pro", sans-serif';
    ctx.fillText("CHECKLIST HÀNH ĐỘNG NGAY", 76, curY + 24);
    curY += 46;

    roundRect(ctx, 76, curY, cardW, 470, 26);
    ctx.fillStyle = THEME.soft;
    ctx.fill();
    ctx.strokeStyle = THEME.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    let ay = curY + 52;
    for (let i = 0; i < actions.length; i++) {
      if (ay > curY + 425) break;
      // Number badge
      roundRect(ctx, 102, ay - 30, 42, 42, 12);
      ctx.fillStyle = THEME.safe;
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = '800 24px "Be Vietnam Pro", sans-serif';
      ctx.fillText(String(i + 1), 116, ay - 1);

      ctx.fillStyle = THEME.ink;
      ctx.font = '600 28px "Be Vietnam Pro", sans-serif';
      const lines = wrapLines(ctx, actions[i], cardW - 115).slice(0, 2);
      for (const l of lines) {
        ctx.fillText(l, 162, ay);
        ay += 40;
      }
      ay += 18;
    }

    // 5. Footer with Emergency Hotlines + Real QR Code
    const footerY = H - 340;
    ctx.strokeStyle = THEME.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(76, footerY - 24);
    ctx.lineTo(W - 76, footerY - 24);
    ctx.stroke();

    // Left footer info
    ctx.fillStyle = THEME.ink;
    ctx.font = '800 28px "Be Vietnam Pro", sans-serif';
    ctx.fillText("Lưu ảnh gửi group phòng trọ!", 76, footerY + 26);

    ctx.fillStyle = THEME.muted;
    ctx.font = '500 24px "Be Vietnam Pro", sans-serif';
    ctx.fillText("Quét mã QR để mở bản tương tác", 76, footerY + 68);
    ctx.fillText("và kiểm tra hợp đồng / tin nhắn 24/7.", 76, footerY + 102);

    // Emergency pill
    roundRect(ctx, 76, footerY + 144, 560, 76, 18);
    ctx.fillStyle = "#FEF2F2";
    ctx.fill();
    ctx.fillStyle = THEME.danger;
    ctx.font = '800 24px "Be Vietnam Pro", sans-serif';
    ctx.fillText("KHẨN CẤP: 115 Cấp cứu · 113 Công an", 104, footerY + 190);

    // Real QR Code bottom-right
    const targetUrl =
      global.location && global.location.href && !global.location.href.startsWith("file:")
        ? global.location.href
        : "https://lachansinhton18.netlify.app";
    drawQRCode(ctx, targetUrl, W - 76 - 230, footerY + 4, 230);
  }

  global.PosterGenerator = {
    render: renderPoster
  };
})(window);
