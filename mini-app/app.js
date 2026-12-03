/**
 * Lá Chắn Sinh Tồn 18+ (Adulting Survival Copilot)
 * Zero-Setup Mobile Web App: Multimodal AI (Gemini / OpenAI-compatible) + Smart Rule-Based Offline Engine
 */
(function () {
  "use strict";

  const STORAGE_KEY = "adulting_copilot_config_v1";

  const state = {
    config: {
      provider: "gemini",
      baseUrl: "https://api.openai.com/v1",
      model: "gemini-2.5-flash",
      apiKey: ""
    },
    systemInstruction: "",
    imageDataUrl: null,
    imageMime: null,
    lastResult: null
  };

  // DOM Elements
  const el = {
    modePill: document.getElementById("modePill"),
    modeLabel: document.getElementById("modeLabel"),
    openSettingsBtn: document.getElementById("openSettingsBtn"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    settingsModal: document.getElementById("settingsModal"),
    providerSelect: document.getElementById("providerSelect"),
    baseUrlField: document.getElementById("baseUrlField"),
    baseUrlInput: document.getElementById("baseUrlInput"),
    modelInput: document.getElementById("modelInput"),
    apiKeyInput: document.getElementById("apiKeyInput"),
    saveKeyBtn: document.getElementById("saveKeyBtn"),
    clearKeyBtn: document.getElementById("clearKeyBtn"),
    userInput: document.getElementById("userInput"),
    cameraBtn: document.getElementById("cameraBtn"),
    uploadBtn: document.getElementById("uploadBtn"),
    cameraInput: document.getElementById("cameraInput"),
    fileInput: document.getElementById("fileInput"),
    imagePreviewWrap: document.getElementById("imagePreviewWrap"),
    imagePreview: document.getElementById("imagePreview"),
    imageInfoText: document.getElementById("imageInfoText"),
    removeImgBtn: document.getElementById("removeImgBtn"),
    analyzeBtn: document.getElementById("analyzeBtn"),
    readyPostersStrip: document.getElementById("readyPostersStrip"),
    resultsFeed: document.getElementById("resultsFeed"),
    posterModal: document.getElementById("posterModal"),
    closePosterBtn: document.getElementById("closePosterBtn"),
    posterCanvas: document.getElementById("posterCanvas"),
    posterStaticImg: document.getElementById("posterStaticImg"),
    downloadPosterBtn: document.getElementById("downloadPosterBtn")
  };

  // --- 1. Knowledge Loader (SKILL.md + references/) ---
  async function loadKnowledgeBase() {
    const kb = window.KNOWLEDGE_BASE || { skill: "", references: {} };
    let skillText = kb.skill;
    const refs = { ...kb.references };

    // Try live fetch only when served from repo root (e.g. /mini-app/index.html)
    if (
      window.location.protocol.startsWith("http") &&
      window.location.pathname.includes("/mini-app/")
    ) {
      const files = [
        ["skill", "../adulting-survival-copilot/SKILL.md"],
        ["thue-tro-bay-coc.md", "../adulting-survival-copilot/references/thue-tro-bay-coc.md"],
        ["viec-lam-lua-dao.md", "../adulting-survival-copilot/references/viec-lam-lua-dao.md"],
        ["bhyt-va-di-lai.md", "../adulting-survival-copilot/references/bhyt-va-di-lai.md"],
        ["so-cuu-nua-dem.md", "../adulting-survival-copilot/references/so-cuu-nua-dem.md"],
        ["ngan-sach-3-hu.md", "../adulting-survival-copilot/references/ngan-sach-3-hu.md"]
      ];
      await Promise.all(
        files.map(async ([key, url]) => {
          try {
            const res = await fetch(url);
            if (res.ok) {
              const txt = await res.text();
              if (key === "skill") skillText = txt;
              else refs[key] = txt;
            }
          } catch (_) {
            // Silent fallback to embedded bundle
          }
        })
      );
    }

    const refDump = Object.entries(refs)
      .map(([name, body]) => `### [${name}]\n${body}`)
      .join("\n\n");

    state.systemInstruction = `${skillText}\n\n## TÀI LIỆU THAM CHIẾU CHI TIẾT\n${refDump}\n\n## ĐỊNH DẠNG ĐẦU RA BẮT BUỘC (JSON)\nHãy trả về DUY NHẤT một JSON object hợp lệ (không bọc markdown thừa nếu không cần) theo schema:\n{\n  "topic": "rent | job | bhyt | firstaid | budget | general",\n  "riskLevel": "danger | warn | safe",\n  "riskLabel": "CẢNH BÁO ĐỎ | CẦN KIỂM TRA KỸ | HƯỚNG DẪN AN TOÀN",\n  "title": "Tiêu đề ngắn gọn <= 60 ký tự",\n  "summary": "Tóm tắt 1-2 câu thân thiện, không chê gà mờ",\n  "points": ["Điểm trọng tâm 1", "Điểm trọng tâm 2", "Điểm trọng tâm 3"],\n  "actions": ["Bước làm ngay 1", "Bước làm ngay 2", "Bước làm ngay 3"],\n  "template": "Mẫu câu nhắn tin/xử lý ngắn gọn (hoặc chuỗi rỗng nếu không cần)"\n}`;
  }

  // --- 2. Settings & Mode Pill ---
  function loadConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && typeof saved === "object") {
        state.config = { ...state.config, ...saved };
      }
    } catch (_) {}
    syncSettingsUI();
  }

  function saveConfig() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.config));
    syncSettingsUI();
  }

  function syncSettingsUI() {
    const hasKey = Boolean(state.config.apiKey && state.config.apiKey.trim().length > 6);
    el.modePill.classList.toggle("ai-on", hasKey);
    el.modeLabel.textContent = hasKey
      ? `AI Vision (${state.config.provider === "gemini" ? "Gemini" : "OpenAI"})`
      : "Offline Rule Engine";

    el.providerSelect.value = state.config.provider;
    el.baseUrlInput.value = state.config.baseUrl || "https://api.openai.com/v1";
    el.modelInput.value = state.config.model || (state.config.provider === "gemini" ? "gemini-2.5-flash" : "gpt-4o-mini");
    el.apiKeyInput.value = state.config.apiKey || "";
    el.baseUrlField.classList.toggle("hidden", state.config.provider !== "openai");
  }

  // --- 3. Image Compression & Preview ---
  function handleImageFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        const maxDim = 1280;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);

        state.imageDataUrl = dataUrl;
        state.imageMime = "image/jpeg";
        el.imagePreview.src = dataUrl;
        el.imageInfoText.textContent = `${w}×${h}px · ${
          state.config.apiKey ? "Sẵn sàng phân tích bằng Vision AI" : "Đính kèm (bật API Key để đọc chữ trong ảnh)"
        }`;
        el.imagePreviewWrap.classList.remove("hidden");
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function clearImage() {
    state.imageDataUrl = null;
    state.imageMime = null;
    el.cameraInput.value = "";
    el.fileInput.value = "";
    el.imagePreviewWrap.classList.add("hidden");
  }

  // --- 4. Smart Rule-Based Engine (Offline Fallback) ---
  const PRESETS = {
    rent: {
      topic: "rent",
      riskLevel: "danger",
      riskLabel: "CẦN KIỂM TRA KỸ",
      title: "Checklist Soi Bẫy Cọc & Hợp Đồng Trọ",
      summary: "Đừng vội chuyển tiền khi chưa kiểm tra đủ 4 điểm cốt lõi bên dưới.",
      points: [
        "Tuyệt đối không chuyển 'cọc giữ chỗ' trước khi xem phòng trực tiếp.",
        "Kiểm tra CCCD người nhận cọc khớp với Sổ hồng hoặc chủ hợp đồng gốc.",
        "Giá điện hợp lý 3.500–4.000đ/kWh; trên 4.500đ/kWh là dấu hiệu chặt chém.",
        "Hỏi rõ toàn bộ phí ẩn: gửi xe, rác, wifi, vệ sinh, giờ giới nghiêm."
      ],
      actions: [
        "Quay video toàn bộ tường, ổ điện, vòi nước, khóa cửa trước khi dọn vào.",
        "Chụp lại chỉ số công tơ điện & đồng hồ nước ngay ngày nhận phòng.",
        "Yêu cầu đăng ký tạm trú trên VNeID/Công an phường và ghi rõ điều kiện hoàn cọc."
      ],
      template:
        "Dạ anh/chị cho em xin xem bản nháp hợp đồng trước và chụp lại chỉ số điện nước hôm nay nhé. Tiền cọc em xin chuyển khoản vào tài khoản chính chủ đứng tên hợp đồng kèm nội dung rõ ràng ạ."
    },
    job: {
      topic: "job",
      riskLevel: "danger",
      riskLabel: "CẢNH BÁO LỪA ĐẢO",
      title: "Nhận Diện Bẫy Việc Làm Thêm Sinh Viên",
      summary: "Việc làm uy tín KHÔNG BAO GIỜ bắt sinh viên đóng tiền trước hoặc giữ bản gốc CCCD.",
      points: [
        "Thu 200k–1tr tiền đồng phục, thẻ nhân viên, phí giữ chỗ = 99% lừa đảo.",
        "CTV online 'chốt đơn / đánh giá / nghe nhạc' cho ăn 30k rồi ép nạp vốn.",
        "Giữ bản gốc CCCD, thẻ sinh viên hoặc rủ mở tài khoản ngân hàng hộ.",
        "Phỏng vấn ở quán cafe lạ, ép mua sản phẩm khởi nghiệp (đa cấp biến tướng)."
      ],
      actions: [
        "Áp dụng 3 KHÔNG: Không nộp tiền – Không giao CCCD gốc – Không ký giấy nợ.",
        "Chặn ngay nếu bị hối 'chuyển khoản gấp để giữ suất'.",
        "Tìm việc qua Phòng Công tác Sinh viên (SAC) hoặc nộp trực tiếp tại chuỗi F&B lớn."
      ],
      template:
        "Dạ em không thể đóng phí trước hoặc giao bản gốc CCCD theo quy định cá nhân ạ. Nếu công ty tuyển dụng minh bạch không thu phí, em xin phép trao đổi tiếp tại văn phòng công ty ạ."
    },
    bhyt: {
      topic: "bhyt",
      riskLevel: "safe",
      riskLabel: "QUY TRÌNH 6 BƯỚC BHYT",
      title: "6 Bước Đi Khám BHYT & Đi Lại Tiết Kiệm",
      summary: "Làm theo đúng 6 bước để đi khám một mình nhanh gọn, được BHYT chi trả 80–100%.",
      points: [
        "B1–B2: Chuẩn bị CCCD / VNeID / thẻ BHYT → Lấy STT ở quầy đăng ký đúng khoa.",
        "B3–B4: Tìm phòng khám và chờ số → Vào khám và đóng tiền tạm ứng/đồng chi trả.",
        "B5–B6: Đi xét nghiệm, lấy kết quả và quay lại phòng khám (nếu có) → Đóng tiền lấy thuốc.",
        "Lưu ý tuyến: Khám đúng nơi ĐK ban đầu hưởng 80%; nếu cần lên BV lớn hãy xin Giấy chuyển tuyến."
      ],
      actions: [
        "1. Chuẩn bị giấy tờ (CCCD, VNeID hoặc thẻ BHYT) + kiểm tra nơi ĐK ban đầu.",
        "2. Lấy STT ở quầy đăng ký đúng khoa → tìm phòng khám và chờ số.",
        "3. Khám & đóng tiền → đi xét nghiệm, quay lại phòng khám đọc kết quả (nếu có) → đóng tiền lấy thuốc."
      ],
      template: ""
    },
    firstaid: {
      topic: "firstaid",
      riskLevel: "warn",
      riskLabel: "SƠ CỨU NỬA ĐÊM",
      title: "Sốt Cao, Bỏng Nhẹ & Pha Oresol Đúng Chuẩn",
      summary: "Bình tĩnh xử lý 15 phút đầu đúng cách. Gọi 115 ngay nếu có dấu hiệu cờ đỏ.",
      points: [
        "Sốt >= 38.5°C: Lau khăn ấm (KHÔNG dùng đá/cồn), uống Paracetamol 500mg cách 4–6h.",
        "Bỏng nhẹ: Xả nước mát sạch 15–20 phút. KHÔNG bôi kem đánh răng, nước mắm, mỡ trăn.",
        "Pha Oresol: Pha ĐÚNG lượng nước ghi trên vỏ gói (200ml/500ml/1L), dùng trong 24h.",
        "CỜ ĐỎ 115: Sốt >= 39.5°C không hạ, co giật, khó thở, bỏng lớn hơn lòng bàn tay."
      ],
      actions: [
        "Kiểm tra nhiệt độ bằng nhiệt kế; bù nước từng ngụm nhỏ liên tục.",
        "Nếu bỏng nước sôi/bô xe: tháo nhẫn/đồng hồ sớm, phủ gạc sạch, không chọc bóng nước.",
        "Nhắn tin ngay cho bạn cùng phòng hoặc chủ trọ biết tình trạng để hỗ trợ kịp thời."
      ],
      template:
        "Alo bạn/anh chị ơi, hiện tại mình đang bị sốt cao / bỏng ở phòng trọ một mình. Mình báo trước để lỡ cần hỗ trợ đi trạm y tế gần nhất nhé."
    }
  };

  function buildBudgetResult(amountVnd) {
    const total = Math.max(1000000, Math.min(20000000, amountVnd || 4000000));
    const jar1 = Math.round(total * 0.65);
    const jar2 = Math.round(total * 0.2);
    const jar3 = total - jar1 - jar2;
    const fmt = (n) => n.toLocaleString("vi-VN") + "đ";

    return {
      topic: "budget",
      riskLevel: "safe",
      riskLabel: "KẾ HOẠCH 3 HŨ",
      title: `Chia Ngân Sách ${fmt(total)} / Tháng`,
      summary: "Áp dụng tỷ lệ 65% Sinh tồn – 20% Học tập – 15% Dự phòng để không bao giờ 'cháy túi' cuối tháng.",
      budgetData: { total, jar1, jar2, jar3 },
      points: [
        `Hũ 1 — Sinh tồn cố định (65% = ${fmt(jar1)}): Trọ ghép/KTX, điện nước, ăn uống cơ bản, xe buýt.`,
        `Hũ 2 — Học tập & Phát triển (20% = ${fmt(jar2)}): Giáo trình, in ấn, quỹ lớp, kỹ năng.`,
        `Hũ 3 — Dự phòng khẩn cấp (15% = ${fmt(jar3)}): Thuốc men, ốm đau, sửa xe, về quê gấp.`
      ],
      actions: [
        `Ngay 3 ngày đầu tháng, chuyển riêng ${fmt(jar3)} (Hũ Dự phòng) sang ví/tài khoản khác.`,
        "Giới hạn đặt đồ ăn online tối đa 1–2 lần/tuần; ưu tiên nấu cơm hoặc căn-tin trường.",
        "Ghi chép 3 khoản chi lớn nhất mỗi tuần để điều chỉnh kịp thời."
      ],
      template: ""
    };
  }

  function extractBudgetVnd(text) {
    const m = text.match(/(\d+(?:[.,]\d+)?)\s*(triệu|tr|m|k|nghìn|ngàn)?/i);
    if (!m) return null;
    const num = parseFloat(m[1].replace(",", "."));
    const unit = (m[2] || "").toLowerCase();
    if (unit === "k" || unit === "nghìn" || unit === "ngàn") return num * 1000;
    if (unit === "triệu" || unit === "tr" || unit === "m") return num * 1000000;
    if (num >= 1 && num <= 20) return num * 1000000;
    if (num >= 1000) return num;
    return null;
  }

  function runRuleEngine(text, hasImage) {
    const lower = (text || "").toLowerCase();

    // Detect custom rent red flags
    if (/trọ|cọc|hợp đồng|phòng|điện|nước|chủ nhà|tạm trú/.test(lower)) {
      const flags = [];
      if (/giữ chỗ|chuyển trước|chuyển khoản trước|đặt cọc trước/.test(lower)) {
        flags.push("PHÁT HIỆN CỜ ĐỎ: Yêu cầu chuyển cọc giữ chỗ trước khi xem phòng trực tiếp!");
      }
      if (/4\.?500|5\.?000|5\.?500|6\.?000/.test(lower)) {
        flags.push("CẢNH BÁO GIÁ ĐIỆN: Mức 4.500đ+/kWh cao hơn mặt bằng sinh viên (3.500–4.000đ).");
      }
      if (/phạt|mất cọc|không hoàn/.test(lower)) {
        flags.push("CHÚ Ý ĐIỀU KHOẢN PHẠT: Cần ghi rõ điều kiện hoàn cọc khi hết hạn hợp đồng.");
      }
      const res = { ...PRESETS.rent };
      if (flags.length > 0) {
        res.riskLevel = "danger";
        res.riskLabel = "CẢNH BÁO ĐỎ";
        res.title = "Phát Hiện Dấu Hiệu Rủi Ro Trong Tin Nhắn / Hợp Đồng";
        res.points = [...flags, ...res.points.slice(0, 4 - flags.length)];
      }
      return res;
    }

    if (/việc|lương|ctv|chốt đơn|đồng phục|cccd|tuyển|part-?time|đa cấp|hoa hồng/.test(lower)) {
      const flags = [];
      if (/đồng phục|thẻ|phí|đặt cọc|nạp tiền|ứng/.test(lower)) {
        flags.push("CỜ ĐỎ TUYỆT ĐỐI: Có dấu hiệu thu phí/ứng tiền trước khi làm việc.");
      }
      if (/cccd|cmnd|giấy tờ gốc/.test(lower)) {
        flags.push("CỜ ĐỎ PHÁP LÝ: Tuyệt đối không giao bản gốc hoặc chụp 2 mặt CCCD gửi link lạ.");
      }
      const res = { ...PRESETS.job };
      if (flags.length > 0) {
        res.points = [...flags, ...res.points.slice(0, 4 - flags.length)];
      }
      return res;
    }

    if (/sốt|bỏng|oresol|thuốc|đau|nhiệt kế|paracetamol|tiêu chảy|cấp cứu/.test(lower)) {
      return { ...PRESETS.firstaid };
    }

    if (/bhyt|bảo hiểm|bệnh viện|khám|tuyến|xe buýt|bus|bến xe|vssid|vneid/.test(lower)) {
      return { ...PRESETS.bhyt };
    }

    if (/ngân sách|3 hũ|chi tiêu|tiết kiệm|triệu|tr|tháng/.test(lower)) {
      const amt = extractBudgetVnd(lower);
      return buildBudgetResult(amt || 4000000);
    }

    // If image attached in offline mode without matching text
    if (hasImage && !lower.trim()) {
      return {
        topic: "rent",
        riskLevel: "warn",
        riskLabel: "CHẾ ĐỘ OFFLINE",
        title: "Đã Nhận Ảnh — Checklist Tự Soi Nhanh",
        summary:
          "Bạn đang dùng Offline Rule Engine nên ảnh chưa được OCR tự động. Hãy nhập ⚙️ API Key để AI đọc chữ trực tiếp, hoặc đối chiếu nhanh checklist sau:",
        points: [
          "Nếu là Hợp đồng trọ: Kiểm tra tên người nhận cọc, giá điện (<= 4.000đ), điều kiện hoàn cọc.",
          "Nếu là Tin tuyển dụng: Kiểm tra xem có yêu cầu đóng phí hay giữ CCCD không.",
          "Nếu là Toa thuốc: Kiểm tra tên thuốc, liều uống sáng/chiều/tối và hạn sử dụng."
        ],
        actions: [
          "Dán thêm 1–2 câu nội dung trong ảnh vào ô văn bản để Rule Engine bắt từ khóa chính xác.",
          "Hoặc bấm nút ⚙️ API Key góc trên phải để bật Gemini Vision đọc ảnh tự động."
        ],
        template: ""
      };
    }

    return {
      topic: "general",
      riskLevel: "warn",
      riskLabel: "TRỢ LÝ OFFLINE",
      title: "Gợi Ý Xử Lý Nhanh Cho Tân Sinh Viên",
      summary:
        "Mình chưa thấy từ khóa cụ thể (trọ, việc làm, BHYT, sơ cứu, ngân sách). Bạn có thể chọn nhanh 1 nút bên trên hoặc dán rõ tình huống hơn nhé!",
      points: [
        "Thuê trọ: Dán tin nhắn chủ trọ hoặc gõ 'cọc giữ chỗ, điện 4500'.",
        "Việc làm: Dán tin tuyển dụng hoặc gõ 'thu phí đồng phục, giữ CCCD'.",
        "Sơ cứu nửa đêm: Gõ 'sốt cao', 'bỏng nước sôi', hoặc 'pha oresol'.",
        "Ngân sách: Gõ số tiền hàng tháng, ví dụ '3.5 triệu/tháng'."
      ],
      actions: [
        "Chọn 1 trong 5 nút chạm nhanh phía trên để xem cẩm nang đầy đủ.",
        "Nhập ⚙️ API Key (Gemini / OpenAI) nếu muốn hỏi đáp tự do mọi tình huống."
      ],
      template: ""
    };
  }

  // --- 5. Real Multimodal AI Callers ---
  function parseAiJson(rawText) {
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    const match = cleaned.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(match ? match[0] : cleaned);
    return {
      topic: parsed.topic || "general",
      riskLevel: ["danger", "warn", "safe"].includes(parsed.riskLevel) ? parsed.riskLevel : "warn",
      riskLabel: parsed.riskLabel || "PHÂN TÍCH AI",
      title: parsed.title || "Kết quả phân tích",
      summary: parsed.summary || "",
      points: Array.isArray(parsed.points) ? parsed.points : [],
      actions: Array.isArray(parsed.actions) ? parsed.actions : [],
      template: parsed.template || ""
    };
  }

  async function callGemini(promptText) {
    const model = (state.config.model || "gemini-2.5-flash").trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(state.config.apiKey.trim())}`;

    const parts = [{ text: promptText || "Hãy phân tích hình ảnh đính kèm theo cẩm nang Lá Chắn Sinh Tồn 18+." }];
    if (state.imageDataUrl) {
      const base64 = state.imageDataUrl.split(",")[1];
      parts.push({
        inlineData: {
          mimeType: state.imageMime || "image/jpeg",
          data: base64
        }
      });
    }

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: state.systemInstruction }] },
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: "application/json"
        }
      })
    });

    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}`);
    }
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Empty Gemini response");
    return parseAiJson(text);
  }

  async function callOpenAICompatible(promptText) {
    const base = (state.config.baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
    const model = (state.config.model || "gpt-4o-mini").trim();

    const userContent = [];
    userContent.push({
      type: "text",
      text: promptText || "Hãy phân tích hình ảnh đính kèm theo cẩm nang Lá Chắn Sinh Tồn 18+."
    });
    if (state.imageDataUrl) {
      userContent.push({
        type: "image_url",
        image_url: { url: state.imageDataUrl }
      });
    }

    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${state.config.apiKey.trim()}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        messages: [
          { role: "system", content: state.systemInstruction },
          { role: "user", content: userContent }
        ]
      })
    });

    if (!res.ok) {
      throw new Error(`OpenAI HTTP ${res.status}`);
    }
    const json = await res.json();
    const text = json?.choices?.[0]?.message?.content;
    if (!text) throw new Error("Empty OpenAI response");
    return parseAiJson(text);
  }

  // --- 6. Render Result Card ---
  function renderResultCard(data, engineSource) {
    state.lastResult = data;

    const card = document.createElement("article");
    card.className = "result-card";

    const badgeClass =
      data.riskLevel === "danger"
        ? "risk-danger"
        : data.riskLevel === "warn"
        ? "risk-warn"
        : "risk-safe";

    const budgetHtml = data.budgetData
      ? `<div class="budget-bars">
          <div>
            <div class="budget-row"><span>Hũ 1 · Sinh tồn (65%)</span><span>${data.budgetData.jar1.toLocaleString("vi-VN")}đ</span></div>
            <div class="budget-track"><div class="budget-fill" style="width:65%;background:var(--accent);"></div></div>
          </div>
          <div>
            <div class="budget-row"><span>Hũ 2 · Học tập (20%)</span><span>${data.budgetData.jar2.toLocaleString("vi-VN")}đ</span></div>
            <div class="budget-track"><div class="budget-fill" style="width:20%;background:var(--warn);"></div></div>
          </div>
          <div>
            <div class="budget-row"><span>Hũ 3 · Dự phòng (15%)</span><span>${data.budgetData.jar3.toLocaleString("vi-VN")}đ</span></div>
            <div class="budget-track"><div class="budget-fill" style="width:15%;background:var(--safe);"></div></div>
          </div>
        </div>`
      : "";

    const pointsHtml = (data.points || []).map((p) => `<li>${escapeHtml(p)}</li>`).join("");
    const actionsHtml = (data.actions || []).map((a) => `<li>${escapeHtml(a)}</li>`).join("");
    const templateHtml = data.template
      ? `<div class="template-box">
          <div class="result-block-title" style="margin-top:0;">Mẫu câu nhắn tin / xử lý</div>
          <div>${escapeHtml(data.template)}</div>
        </div>`
      : "";

    card.innerHTML = `
      <div class="result-header">
        <span class="risk-badge ${badgeClass}">${escapeHtml(data.riskLabel)}</span>
        <span class="source-tag">${escapeHtml(engineSource)}</span>
      </div>
      <h3 class="result-title">${escapeHtml(data.title)}</h3>
      <p class="result-summary">${escapeHtml(data.summary)}</p>
      ${budgetHtml}
      ${pointsHtml ? `<div class="result-block-title">Điểm bất thường / Trọng tâm</div><ul class="result-list">${pointsHtml}</ul>` : ""}
      ${actionsHtml ? `<div class="result-block-title">Việc cần làm ngay</div><ul class="result-list">${actionsHtml}</ul>` : ""}
      ${templateHtml}
      <div class="result-footer">
        <button type="button" class="secondary-btn accent-outline js-poster-btn">🖼️ Tạo Poster bỏ túi (9:16)</button>
        ${data.template ? `<button type="button" class="secondary-btn js-copy-btn">📋 Chép mẫu câu</button>` : ""}
      </div>
    `;

    card.querySelector(".js-poster-btn").addEventListener("click", () => openPosterModal(data));
    const copyBtn = card.querySelector(".js-copy-btn");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(data.template);
          copyBtn.textContent = "✓ Đã chép";
          setTimeout(() => (copyBtn.textContent = "📋 Chép mẫu câu"), 1600);
        } catch (_) {}
      });
    }

    el.resultsFeed.prepend(card);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // --- 7. Main Analyze Flow ---
  async function analyzeInput(overrideText) {
    const text = (typeof overrideText === "string" ? overrideText : el.userInput.value).trim();
    const hasImage = Boolean(state.imageDataUrl);
    if (!text && !hasImage) {
      el.userInput.focus();
      return;
    }

    const hasKey = Boolean(state.config.apiKey && state.config.apiKey.trim().length > 6);
    el.analyzeBtn.disabled = true;
    el.analyzeBtn.textContent = hasKey ? "Đang quét AI..." : "Đang phân tích...";

    try {
      if (hasKey) {
        const aiResult =
          state.config.provider === "gemini"
            ? await callGemini(text)
            : await callOpenAICompatible(text);
        renderResultCard(aiResult, `AI Vision · ${state.config.model}`);
      } else {
        const offlineRes = runRuleEngine(text, hasImage);
        renderResultCard(offlineRes, "Offline Rule Engine");
      }
    } catch (err) {
      // Never crash demo on API error -> graceful fallback
      const fallbackRes = runRuleEngine(text, hasImage);
      renderResultCard(fallbackRes, `Offline Fallback (AI lỗi: ${err.message})`);
    } finally {
      el.analyzeBtn.disabled = false;
      el.analyzeBtn.textContent = "Quét ngay";
    }
  }

  // --- 8. Poster Modal ---
  let currentStaticPoster = null;

  function openPosterModal(data) {
    if (data && data.staticSrc) {
      currentStaticPoster = data;
      el.posterCanvas.classList.add("hidden");
      el.posterStaticImg.src = data.staticSrc;
      el.posterStaticImg.classList.remove("hidden");
    } else {
      currentStaticPoster = null;
      el.posterStaticImg.classList.add("hidden");
      el.posterCanvas.classList.remove("hidden");
      window.PosterGenerator.render(el.posterCanvas, data);
    }
    el.posterModal.classList.add("open");
  }

  // --- 9. Event Listeners ---
  function bindEvents() {
    el.openSettingsBtn.addEventListener("click", () => {
      syncSettingsUI();
      el.settingsModal.classList.add("open");
    });

    el.closeSettingsBtn.addEventListener("click", () => el.settingsModal.classList.remove("open"));
    el.settingsModal.addEventListener("click", (e) => {
      if (e.target === el.settingsModal) el.settingsModal.classList.remove("open");
    });

    el.providerSelect.addEventListener("change", () => {
      const p = el.providerSelect.value;
      el.baseUrlField.classList.toggle("hidden", p !== "openai");
      if (p === "gemini" && (!el.modelInput.value || el.modelInput.value.includes("gpt"))) {
        el.modelInput.value = "gemini-2.5-flash";
      } else if (p === "openai" && (!el.modelInput.value || el.modelInput.value.includes("gemini"))) {
        el.modelInput.value = "gpt-4o-mini";
      }
    });

    el.saveKeyBtn.addEventListener("click", () => {
      state.config.provider = el.providerSelect.value;
      state.config.baseUrl = el.baseUrlInput.value.trim() || "https://api.openai.com/v1";
      state.config.model = el.modelInput.value.trim() || "gemini-2.5-flash";
      state.config.apiKey = el.apiKeyInput.value.trim();
      saveConfig();
      el.settingsModal.classList.remove("open");
    });

    el.clearKeyBtn.addEventListener("click", () => {
      state.config.apiKey = "";
      saveConfig();
      el.settingsModal.classList.remove("open");
    });

    el.cameraBtn.addEventListener("click", () => el.cameraInput.click());
    el.uploadBtn.addEventListener("click", () => el.fileInput.click());
    el.cameraInput.addEventListener("change", (e) => handleImageFile(e.target.files[0]));
    el.fileInput.addEventListener("change", (e) => handleImageFile(e.target.files[0]));
    el.removeImgBtn.addEventListener("click", clearImage);

    el.analyzeBtn.addEventListener("click", () => analyzeInput());
    el.userInput.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") analyzeInput();
    });

    document.querySelectorAll(".quick-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const topic = btn.dataset.topic;
        if (topic === "budget") {
          const typed = extractBudgetVnd(el.userInput.value);
          renderResultCard(buildBudgetResult(typed || 4000000), "Offline 3-Hũ Calculator");
        } else if (PRESETS[topic]) {
          renderResultCard({ ...PRESETS[topic] }, "Cẩm nang 1 chạm");
        }
      });
    });

    el.closePosterBtn.addEventListener("click", () => el.posterModal.classList.remove("open"));
    el.posterModal.addEventListener("click", (e) => {
      if (e.target === el.posterModal) el.posterModal.classList.remove("open");
    });

    el.downloadPosterBtn.addEventListener("click", () => {
      const link = document.createElement("a");
      if (currentStaticPoster) {
        link.download = currentStaticPoster.filename || "infographic-poster.jpg";
        link.href = currentStaticPoster.staticSrc;
      } else {
        link.download = `la-chan-sinh-ton-${Date.now()}.png`;
        link.href = el.posterCanvas.toDataURL("image/png");
      }
      link.click();
    });
  }

  // --- 8b. Pre-built Ready-to-Save Pocket Posters (Illustrated Infographics) ---
  const READY_POSTERS = [
    {
      slug: "di-kham-bhyt",
      shortTitle: "Đi khám BHYT (6 bước)",
      staticSrc: "posters/bhyt-infographic.jpg",
      filename: "poster-di-kham-bhyt-6-buoc.jpg"
    },
    {
      slug: "so-cuu-nua-dem",
      shortTitle: "Sơ cứu nửa đêm (4 bước)",
      staticSrc: "posters/so-cuu-infographic.jpg",
      filename: "poster-so-cuu-nua-dem.jpg"
    },
    {
      slug: "bay-coc-tro",
      shortTitle: "Soi bẫy cọc trọ (4 bước)",
      staticSrc: "posters/bay-coc-tro-infographic.jpg",
      filename: "poster-soi-bay-coc-tro.jpg"
    },
    {
      slug: "ngan-sach-3-hu",
      shortTitle: "Chia ngân sách 3 hũ (4 triệu/tháng)",
      data: buildBudgetResult(4000000)
    }
  ];

  function renderReadyPosters() {
    if (!el.readyPostersStrip) return;
    el.readyPostersStrip.innerHTML = "";
    const offscreen = document.createElement("canvas");

    READY_POSTERS.forEach((item) => {
      let thumbSrc = item.staticSrc;
      let downloadName = item.filename || `poster-${item.slug}.png`;
      if (!thumbSrc && item.data && window.PosterGenerator) {
        window.PosterGenerator.render(offscreen, item.data);
        thumbSrc = offscreen.toDataURL("image/png");
      }

      const card = document.createElement("div");
      card.className = "ready-poster-card";
      card.innerHTML = `
        <img class="ready-poster-thumb" src="${thumbSrc}" alt="${escapeHtml(item.shortTitle)}" />
        <div class="ready-poster-title">${escapeHtml(item.shortTitle)}</div>
        <div class="ready-poster-actions">
          <button type="button" class="mini-pill-btn js-view-ready">Xem</button>
          <button type="button" class="mini-pill-btn primary js-save-ready">Lưu</button>
        </div>
      `;

      const openView = () => openPosterModal(item.staticSrc ? item : item.data);
      card.querySelector(".ready-poster-thumb").addEventListener("click", openView);
      card.querySelector(".js-view-ready").addEventListener("click", openView);
      card.querySelector(".js-save-ready").addEventListener("click", () => {
        const link = document.createElement("a");
        link.download = downloadName;
        link.href = thumbSrc;
        link.click();
      });

      el.readyPostersStrip.appendChild(card);
    });
  }

  // --- Init ---
  loadConfig();
  loadKnowledgeBase();
  bindEvents();
  renderReadyPosters();
  // Show a welcoming starter card on first load
  renderResultCard({ ...PRESETS.rent }, "Cẩm nang 1 chạm");
})();
