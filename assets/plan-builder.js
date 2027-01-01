// AnatomyPT 3D · Interactive 7-Day PT Workout Plan Builder
// Manages localStorage plan, 4 science-backed templates (including 8-week beginner combo), weekly volume analytics, Zalo export, share URL & print.

(function () {
  const AP = window.AnatomyPlan;
  if (!AP) return;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  let state = {
    plan: AP.load(),
    activeDayIdx: Math.max(0, new Date().getDay() === 0 ? 6 : new Date().getDay() - 1),
    baiMap: {},
    dlMap: {},
    bais: [],
    groups: [],
    goalText: {
      hypertrophy: "Tăng cơ (Hypertrophy)",
      strength: "Sức mạnh (Strength)",
      fatloss: "Giảm mỡ và sức bền",
      rehab: "Phục hồi vận động",
    },
  };

  const TEMPLATES = {
    ppl: {
      name: "Push / Pull / Legs · 6 buổi",
      goal: "hypertrophy",
      days: {
        t2: {
          focus: "Push A · Ngực, vai, tay sau",
          exercises: [
            ["day-nguc-ta-don", 4, "6-8", 150, "Giữ bả vai ép xuống ghế, chạm ngực nhẹ"],
            ["day-vai-dung-hai-ta", 3, "8-12", 90, "Không nhún gối lấy đà"],
            ["day-nguc-doc-len", 3, "8-12", 90, "Ghế dốc 30 độ tập trung ngực trên"],
            ["keo-cap-mot-tay", 3, "12-15", 60, "Phát triển cơ vai sau trợ lực"],
            ["duoi-tay-qua-dau-cap", 3, "10-15", 60, "Bó dài tam đầu ở tư thế giãn"],
          ],
        },
        t3: {
          focus: "Pull A · Xô, lưng, tay trước",
          exercises: [
            ["keo-xa-don", 4, "6-10", 150, "Kéo khuỷu xuống hông, giữ thân ổn định"],
            ["keo-cap-ngoi", 3, "8-12", 90, "Ếp bả vai về sau ở điểm co ngắn"],
            ["keo-cap-ngoi-mot-tay", 3, "10-12", 75, "Kiểm soát vai không xoay trước"],
            ["cuon-tay-ta-don", 3, "8-12", 75, "Giữ khuỷu cố định bên thân"],
            ["dang-vai-sau", 3, "12-15", 60, "Cân bằng khối lượng vai sau"],
          ],
        },
        t4: {
          focus: "Legs A · Đùi trước, đùi sau, mông",
          exercises: [
            ["squat-ta-don", 4, "6-8", 180, "Gối theo hướng mũi chân, siết core"],
            ["deadlift-romania", 4, "8-10", 120, "Đẩy hông về sau, cảm nhận chuỗi sau"],
            ["dap-dui-may", 3, "10-12", 90, "Khối lượng phụ trợ an toàn cho đùi trước"],
            ["cuon-chan-ngoi", 3, "10-12", 75, "Gồng mũi bàn chân, giữ nhịp hạ chậm"],
            ["plank", 3, "30-45 giây", 60, "Giữ đường thẳng đầu - hông - gót"],
          ],
        },
        t5: {
          focus: "Push B · Tạ đơn & vai giữa",
          exercises: [
            ["day-nguc-doc-len", 4, "8-12", 90, "Tạ đơn cho phép biên độ tự nhiên hơn"],
            ["day-vai-ngoi-ta-don", 3, "10-12", 75, "Tựa lưng ghế giảm tải cột sống"],
            ["dang-vai-ta-don", 3, "12-15", 60, "Nâng đến ngang vai, không giật"],
            ["day-nguc-cap-dung", 3, "12-15", 60, "Khép tay trước ngực ở cuối biên độ"],
            ["duoi-tay-qua-dau-cap", 3, "12-15", 60, "Giữ khuỷu hướng về trước"],
          ],
        },
        t6: {
          focus: "Pull B · Xô dày, tay trước & bụng",
          exercises: [
            ["keo-cap-tren-xuong", 4, "8-12", 90, "Kéo xương ức về phía thanh, xô căng"],
            ["keo-cap-thang-tay", 3, "12-15", 60, "Cô lập cơ xô ở biên độ ngắn"],
            ["keo-xa-ngua-tay", 3, "8-12", 90, "Tay nắm ngửa tăng tham gia nhị đầu"],
            ["cuon-tay-kieu-bua", 3, "10-12", 60, "Góc nắm trung tính giảm áp lực cổ tay"],
            ["gap-bung-nguoc", 3, "12-15", 60, "Cuộn xương chậu thay vì kéo cổ"],
          ],
        },
        t7: {
          focus: "Legs B · Chuỗi sau & bắp chân",
          exercises: [
            ["deadlift", 4, "5-6", 180, "Siết lưng, giữ tạ sát ống chân"],
            ["day-hong-ta-don", 4, "8-12", 90, "Gồng mông ở đỉnh, không ưỡn lưng dưới"],
            ["squat-bulgaria", 3, "8-12", 90, "Thân hơi ngả trước nhấn mông và đùi sau"],
            ["cuon-chan-nam", 3, "10-12", 75, "Gối không nhấc khỏi đệm"],
            ["dead-bug", 3, "10-12", 60, "Kiểm soát chống xoay thân"],
          ],
        },
        cn: { focus: "Nghỉ chủ động và giãn cơ", rest: true, exercises: [] },
      },
    },
    upper_lower: {
      name: "Upper / Lower · 4 buổi",
      goal: "hypertrophy",
      days: {
        t2: {
          focus: "Upper A · Đẩy & kéo ngang",
          exercises: [
            ["day-nguc-ta-don", 4, "6-8", 150, "Khối lượng nặng đầu tuần cho ngực"],
            ["keo-cap-ngoi", 4, "8-12", 90, "Giữ ép bả vai ổn định"],
            ["day-vai-dung-hai-ta", 3, "8-12", 90, "Đẩy vai tạ đơn kiểm soát"],
            ["keo-cap-mot-tay", 3, "10-12", 75, "Hạ chậm 2-3 giây"],
            ["cuon-tay-ta-don", 3, "8-12", 75, "Không vung thân"],
            ["duoi-tay-qua-dau-cap", 3, "10-15", 60, "Chú ý biên độ giãn bó dài"],
          ],
        },
        t3: {
          focus: "Lower A · Squat & RDL",
          exercises: [
            ["squat-ta-don", 4, "6-8", 180, "Hít vào siết bụng trước khi hạ"],
            ["deadlift-romania", 4, "8-10", 120, "Giữ xương chậu trung tính"],
            ["dap-dui-may", 3, "10-12", 90, "Bổ trợ đùi trước"],
            ["cuon-chan-ngoi", 3, "10-12", 75, "Nhấn đùi sau và khoeo"],
            ["plank", 3, "30-45 giây", 60, "Chống ưỡn lưng dưới"],
          ],
        },
        t4: { focus: "Nghỉ hoặc đi bộ nhẹ 20-30 phút", rest: true, exercises: [] },
        t5: {
          focus: "Upper B · Kéo dọc & đẩy dốc",
          exercises: [
            ["keo-xa-don", 4, "6-10", 150, "Tăng chiều dày cơ lưng chính"],
            ["day-nguc-doc-len", 4, "8-12", 90, "Tập trung ngực trên"],
            ["keo-cap-tren-xuong", 3, "10-12", 75, "Kéo khuỷu sát cơ thể"],
            ["dang-vai-ta-don", 3, "12-15", 60, "Tăng khối lượng vai giữa"],
            ["dang-vai-sau", 3, "12-15", 60, "Cân bằng vai sau"],
            ["cuon-tay-kieu-bua", 3, "10-12", 60, "Nắm trung tính thoải mái khớp tay"],
          ],
        },
        t6: {
          focus: "Lower B · Hinge & mông đùi sau",
          exercises: [
            ["deadlift", 4, "5-6", 180, "Tạ sát thân, siết xô và mông"],
            ["day-hong-ta-don", 4, "8-12", 90, "Kết thúc bằng duỗi hông hoàn toàn"],
            ["squat-bulgaria", 3, "8-12", 90, "Từng chân kiểm soát cân bằng hông"],
            ["cuon-chan-nam", 3, "10-12", 75, "Không tạo đà"],
            ["dead-bug", 3, "10-12", 60, "Ổn định vùng thắt lưng"],
          ],
        },
        t7: { focus: "Hồi phục chủ động", rest: true, exercises: [] },
        cn: { focus: "Nghỉ hoàn toàn", rest: true, exercises: [] },
      },
    },
    beginner: {
      name: "Người mới · 8 tuần (Giai đoạn 1)",
      goal: "fatloss",
      days: {
        t2: {
          focus: "GĐ1 Buổi A · Toàn thân nền tảng",
          exercises: [
            ["squat-tay-khong", 3, "8-10", 90, "Tuần 1-2 tay không: ngồi chậm như đặt xuống ghế, gối theo mũi chân"],
            ["hit-dat-chong-goi", 3, "6-8", 75, "Chống gối tạo mặt phẳng thân thẳng; khuỷu hơi mở 45 độ"],
            ["keo-ta-don-tua-nguc", 3, "10-12", 75, "Tựa ngực lên ghế đỡ lưng dưới; ép bả vai trước khi kéo"],
            ["dead-bug", 3, "6 mỗi bên", 60, "Ép lưng dưới sát sàn, duỗi chậm; dừng nếu lưng võng"],
          ],
        },
        t3: { focus: "Nghỉ chủ động · đi bộ nhẹ 15-20 phút", rest: true, exercises: [] },
        t4: {
          focus: "GĐ1 Buổi B · Hinge & máy an toàn",
          exercises: [
            ["gap-hong-gay", 3, "8", 90, "Gậy chạm 3 điểm (đầu, lưng trên, xương cùng); đẩy hông ra sau"],
            ["dap-dui-may", 3, "10-12", 90, "Tựa lưng và mông áp đệm, hạ tới gối khoảng 90 độ mà mông không cuộn"],
            ["day-vai-day-khang-luc", 3, "8-10", 75, "Đứng chắc hai chân, đẩy dây qua tai, không ưỡn lưng"],
            ["bird-dog", 3, "6 mỗi bên", 60, "Quỳ 4 điểm, đưa tay và chân đối diện ngang hông, giữ 3-5 giây"],
          ],
        },
        t5: { focus: "Nghỉ hoàn toàn hoặc giãn cơ nhẹ", rest: true, exercises: [] },
        t6: {
          focus: "GĐ1 Buổi C · Squat ghế & kéo cáp",
          exercises: [
            ["squat-cham-ghe", 3, "8-10", 90, "Ghế cao sau gót, chạm nhẹ mông vào ghế là đứng lên ngay"],
            ["keo-cap-tren-xuong", 3, "10-12", 75, "Hạ vai trước rồi kéo khuỷu về hông, không ngả hẳn người ra sau"],
            ["nam-nang-hong", 3, "10-12", 60, "Siết mông trước khi nâng hông ngang vai-gối; dừng 1 giây ở đỉnh"],
            ["plank", 3, "20-30 giây", 60, "Chống cẳng tay dưới vai, siết bụng và mông; mỏi thì chống gối"],
          ],
        },
        t7: { focus: "Vận động nhẹ / đi bộ", rest: true, exercises: [] },
        cn: { focus: "Nghỉ hoàn toàn", rest: true, exercises: [] },
      },
    },
    fullbody: {
      name: "Full Body · 3 buổi",
      goal: "strength",
      days: {
        t2: {
          focus: "Full Body A · Squat & đẩy",
          exercises: [
            ["squat-ta-don", 4, "6-8", 180, "Động tác chính đầu buổi khi sung sức nhất"],
            ["day-nguc-ta-don", 3, "8-10", 120, "Giữ bả vai ép chắc"],
            ["keo-cap-ngoi", 3, "8-12", 90, "Kéo về rốn, siết lưng giữa"],
            ["plank", 3, "30-45 giây", 60, "Ổn định thân giữa"],
            ["cuon-tay-ta-don", 2, "10-12", 60, "Tay trước khối lượng vừa"],
          ],
        },
        t3: { focus: "Đi bộ nhẹ hoặc giãn cơ 20 phút", rest: true, exercises: [] },
        t4: {
          focus: "Full Body B · Hinge & kéo xà",
          exercises: [
            ["deadlift-romania", 4, "8-10", 120, "Đẩy hông lùi sau, giữ tạ sát đùi"],
            ["keo-xa-don", 3, "6-10", 120, "Keo xà xây dựng chuỗi kéo dọc"],
            ["day-vai-dung-hai-ta", 3, "8-12", 90, "Đẩy qua đầu kiểm soát"],
            ["dap-dui-may", 3, "10-12", 90, "Bổ trợ chân ít mệt thần kinh"],
            ["gap-bung-nguoc", 3, "12-15", 60, "Kiểm soát core"],
          ],
        },
        t5: { focus: "Nghỉ chủ động", rest: true, exercises: [] },
        t6: {
          focus: "Full Body C · Kéo ngang & đẩy dốc",
          exercises: [
            ["deadlift", 3, "5-6", 180, "Duy trì kỹ thuật hinge chuẩn"],
            ["day-nguc-doc-len", 3, "8-12", 90, "Phát triển ngực trên"],
            ["keo-cap-tren-xuong", 3, "10-12", 75, "Kéo xô toàn biên độ"],
            ["day-hong-ta-don", 3, "10-12", 75, "Tăng sức mạnh mông hông"],
            ["duoi-tay-qua-dau-cap", 2, "10-15", 60, "Bổ trợ tay sau"],
          ],
        },
        t7: { focus: "Vận động nhẹ / giãn cơ", rest: true, exercises: [] },
        cn: { focus: "Nghỉ hoàn toàn", rest: true, exercises: [] },
      },
    },
  };

  function uid(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function savePlan() {
    AP.save(state.plan);
    AP.syncWeekSnapshot(state.plan);
    updatePrintSheet();
  }

  function renderProgress() {
    if (!$("#progressPanel")) return;
    const plan = state.plan;
    const prog = AP.loadProgress();
    const streaks = AP.computeStreaks(prog);
    const cmp = AP.getWeekComparison(plan);
    const todayId = AP.getTodayDayId();

    $("#weekBadge").textContent = `Tuần ${cmp.currentKey}`;
    $("#statStreak").textContent = `${streaks.current} ngày`;
    $("#statBestStreak").textContent = `${streaks.best} ngày`;
    $("#statWeekDone").textContent = `${cmp.curSum}/${cmp.curPlanned}`;

    const todayBtn = $("#btnCheckinToday");
    if (todayBtn) {
      todayBtn.setAttribute("aria-pressed", streaks.checkedToday ? "true" : "false");
      todayBtn.textContent = streaks.checkedToday ? "Đã check-in hôm nay ✓" : "Check-in buổi hôm nay";
    }

    const activeDay = plan.days[state.activeDayIdx];
    const curSnap = (prog.weeks[cmp.currentKey] || {})[activeDay.id];
    const dayChecked = Boolean(curSnap?.checkedIn);
    const dayBtn = $("#btnDayCheckin");
    const dayLbl = $("#dayCheckinLabel");
    if (dayLbl) dayLbl.textContent = AP.DAY_LABELS[state.activeDayIdx];
    if (dayBtn) {
      dayBtn.setAttribute("aria-pressed", dayChecked ? "true" : "false");
      dayBtn.title = dayChecked ? `Đã check-in ${AP.DAY_LABELS[state.activeDayIdx]}` : `Check-in ${AP.DAY_LABELS[state.activeDayIdx]}`;
    }

    const deltaEl = $("#weekDelta");
    if (cmp.curSum === 0 && cmp.prevSum === 0) {
      deltaEl.className = "week-delta";
      deltaEl.textContent = "Hoàn thành bài tập hoặc nhấn Check-in hôm nay để bắt đầu chuỗi kiên trì.";
    } else if (cmp.prevSum === 0) {
      deltaEl.className = "week-delta up";
      deltaEl.textContent = `Tuần này đã hoàn thành ${cmp.curSum} bài. Chưa có dữ liệu tuần trước để so sánh.`;
    } else if (cmp.delta > 0) {
      deltaEl.className = "week-delta up";
      deltaEl.textContent = `Tăng +${cmp.delta} bài so với tuần trước (${cmp.curSum} so với ${cmp.prevSum}).`;
    } else if (cmp.delta < 0) {
      deltaEl.className = "week-delta down";
      deltaEl.textContent = `Giảm ${Math.abs(cmp.delta)} bài so với tuần trước (${cmp.curSum} so với ${cmp.prevSum}). Cần duy trì nhịp đều hơn.`;
    } else {
      deltaEl.className = "week-delta";
      deltaEl.textContent = `Ngang bằng tuần trước (${cmp.curSum} bài). Hoàn thành thêm 1 bài để bứt phá.`;
    }

    const chart = $("#weekChart");
    const maxVal = Math.max(1, ...cmp.days.map((d) => Math.max(d.prevDone, d.curDone)));
    chart.innerHTML = cmp.days
      .map((d) => {
        const prevH = d.prevDone ? Math.max(6, Math.round((d.prevDone / maxVal) * 82)) : 2;
        const curH = d.curDone ? Math.max(6, Math.round((d.curDone / maxVal) * 82)) : 2;
        const isToday = d.id === todayId;
        return `<div class="wk-col${isToday ? " is-today" : ""}" title="${d.label}: tuần này ${d.curDone} bài, tuần trước ${d.prevDone} bài${d.curChecked ? " (đã check-in)" : ""}">
          <div class="wk-bars">
            <div class="wk-bar prev" style="height:${prevH}px"></div>
            <div class="wk-bar cur${d.curDone ? " has-val" : ""}" style="height:${curH}px"></div>
          </div>
          <span class="wk-nums">${d.curDone}<small>/${d.prevDone}</small></span>
          <span class="wk-label">${d.short}<i class="wk-dot${d.curChecked ? " on" : ""}"></i></span>
        </div>`;
      })
      .join("");
  }

  function applyTemplate(key, silent = false) {
    const tpl = TEMPLATES[key];
    if (!tpl) return;
    if (!silent) {
      const ok = window.confirm(`Tải mẫu "${tpl.name}"? Các bài tập hiện tại trên lịch sẽ được thay thế.`);
      if (!ok) return;
    }
    const fresh = AP.emptyPlan();
    fresh.trainee = state.plan.trainee;
    fresh.goal = tpl.goal;
    fresh.template = key;
    fresh.days.forEach((d) => {
      const src = tpl.days[d.id];
      if (!src) return;
      d.focus = src.focus || "";
      d.rest = Boolean(src.rest);
      d.exercises = (src.exercises || []).map((arr) => ({
        uid: uid("ex"),
        slug: arr[0],
        name: state.baiMap[arr[0]]?.ten || arr[0],
        sets: arr[1],
        reps: arr[2],
        rest: arr[3],
        note: arr[4] || "",
        done: false,
      }));
    });
    state.plan = fresh;
    savePlan();
    renderAll();
    AP.showToast(`Đã tải mẫu ${tpl.name}`);
  }

  function renderDayStrip() {
    const strip = $("#dayStrip");
    strip.innerHTML = "";
    state.plan.days.forEach((day, idx) => {
      const sel = idx === state.activeDayIdx;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "day-tab" + (sel ? " active-day" : "") + (day.rest ? " rest-day" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", sel ? "true" : "false");
      const doneCnt = day.exercises.filter((e) => e.done).length;
      const cntTxt = day.rest && !day.exercises.length ? "Nghỉ" : `${day.exercises.length} bài`;
      const prog = day.exercises.length ? `${doneCnt}/${day.exercises.length}` : "";
      const sub = day.focus || (day.rest ? "Nghỉ chủ động" : "Chưa có bài");
      btn.innerHTML = `
        <span class="day-tab-head"><b>${AP.DAY_SHORT[idx]}</b><span class="day-tab-progress">${prog || cntTxt}</span></span>
        <span class="day-tab-sub">${escapeHtml(sub)}</span>
      `;
      btn.addEventListener("click", () => {
        state.activeDayIdx = idx;
        renderAll();
      });
      strip.appendChild(btn);
    });
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderActiveDay() {
    const day = state.plan.days[state.activeDayIdx];
    const label = AP.DAY_LABELS[state.activeDayIdx];
    $("#activeDayTitle").textContent = label;
    const totalSets = AP.dayTotalSets(day);
    $("#activeDayStats").textContent = `${day.exercises.length} bài · ${totalSets} hiệp`;

    const focusInput = $("#dayFocusInput");
    focusInput.value = day.focus || "";
    $("#dayRestCheck").checked = Boolean(day.rest);

    const list = $("#dayExerciseList");
    list.innerHTML = "";

    if (!day.exercises.length) {
      list.innerHTML = `<div class="empty-day"><b>${day.rest ? "Ngày nghỉ chủ động" : "Ngày tập trống"}</b>${
        day.rest
          ? "Học viên nên đi bộ nhẹ, ngủ đủ giấc và bù nước. Bạn vẫn có thể thêm bài tập nếu muốn."
          : 'Dùng ô tìm kiếm bên phải để thêm bài tập từ kho 144 bài, hoặc nhấn mẫu giáo án phía trên.'
      }</div>`;
      return;
    }

    day.exercises.forEach((ex, exIdx) => {
      const card = document.createElement("article");
      card.className = "ex-card" + (ex.done ? " done" : "");
      const en = state.baiMap[ex.slug]?.en || "";
      const slugEnc = encodeURIComponent(ex.slug);
      card.innerHTML = `
        <div class="ex-top">
          <input type="checkbox" class="ex-done-box" ${ex.done ? "checked" : ""} aria-label="Đánh dấu hoàn thành ${escapeHtml(ex.name)}">
          <div class="ex-main">
            <span class="ex-name">${escapeHtml(ex.name)}</span>
            ${en ? `<span class="ex-sub" lang="en">${escapeHtml(en)}</span>` : ""}
            <div class="ex-links">
              <a href="/?bai=${slugEnc}">Xem 3D →</a>
              <a href="/bai-tap/${slugEnc}/">Trang hướng dẫn →</a>
            </div>
          </div>
          <div class="ex-tools">
            <button type="button" class="icon-mini" data-act="up" title="Đưa lên trên" ${exIdx === 0 ? "disabled" : ""}>↑</button>
            <button type="button" class="icon-mini" data-act="down" title="Đưa xuống dưới" ${exIdx === day.exercises.length - 1 ? "disabled" : ""}>↓</button>
            <button type="button" class="icon-mini del" data-act="del" title="Xóa khỏi ngày">×</button>
          </div>
        </div>
        <div class="ex-fields">
          <div class="mini-field">
            <label>Hiệp</label>
            <input type="number" min="1" max="12" value="${ex.sets}" data-field="sets">
          </div>
          <div class="mini-field">
            <label>Số lần</label>
            <input type="text" maxlength="20" value="${escapeHtml(ex.reps)}" data-field="reps">
          </div>
          <div class="mini-field">
            <label>Nghỉ (giây)</label>
            <input type="number" min="15" max="300" step="5" value="${ex.rest}" data-field="rest">
          </div>
          <div class="mini-field">
            <label>Ghi chú PT</label>
            <input type="text" maxlength="160" value="${escapeHtml(ex.note)}" placeholder="Kỹ thuật, tempo, nhịp thở..." data-field="note">
          </div>
        </div>
      `;

      card.querySelector(".ex-done-box").addEventListener("change", (e) => {
        ex.done = e.target.checked;
        savePlan();
        renderDayStrip();
        renderActiveDay();
        renderProgress();
      });

      card.querySelectorAll(".ex-tools button").forEach((tb) => {
        tb.addEventListener("click", () => {
          const act = tb.dataset.act;
          if (act === "del") {
            day.exercises.splice(exIdx, 1);
          } else if (act === "up" && exIdx > 0) {
            [day.exercises[exIdx - 1], day.exercises[exIdx]] = [day.exercises[exIdx], day.exercises[exIdx - 1]];
          } else if (act === "down" && exIdx < day.exercises.length - 1) {
            [day.exercises[exIdx + 1], day.exercises[exIdx]] = [day.exercises[exIdx], day.exercises[exIdx + 1]];
          }
          savePlan();
          renderAll();
        });
      });

      card.querySelectorAll("input[data-field]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const f = inp.dataset.field;
          if (f === "sets") ex.sets = Math.max(1, Math.min(12, Number(inp.value) || 3));
          else if (f === "reps") ex.reps = String(inp.value || "8-12").slice(0, 20);
          else if (f === "rest") ex.rest = Math.max(15, Math.min(300, Number(inp.value) || 90));
          else if (f === "note") ex.note = String(inp.value || "").slice(0, 160);
          savePlan();
          renderActiveDay();
          renderVolumeAnalytics();
          renderDayStrip();
        });
      });

      list.appendChild(card);
    });
  }

  function renderVolumeAnalytics() {
    const patternSets = new Map();
    const muscleSets = new Map();
    let activeDays = 0;
    let totalEx = 0;
    let totalSets = 0;

    for (const day of state.plan.days) {
      if (day.exercises.length) activeDays++;
      for (const ex of day.exercises) {
        totalEx++;
        totalSets += ex.sets;
        const info = state.baiMap[ex.slug];
        const pat = (info?.nhom && info.nhom.cd) || "Khác";
        patternSets.set(pat, (patternSets.get(pat) || 0) + ex.sets);
        const chinh = info?.chinh || [];
        const phu = info?.phu || [];
        for (const m of chinh) {
          const vn = state.dlMap[m]?.v || m;
          muscleSets.set(vn, (muscleSets.get(vn) || 0) + ex.sets);
        }
        for (const m of phu) {
          const vn = state.dlMap[m]?.v || m;
          muscleSets.set(vn, (muscleSets.get(vn) || 0) + ex.sets * 0.5);
        }
      }
    }

    $("#statDays").textContent = `${activeDays}/7`;
    $("#statEx").textContent = String(totalEx);
    $("#statSets").textContent = String(totalSets);

    // Movement pattern bars
    const patOrder = ["ĐẨY NGANG", "ĐẨY DỌC", "KÉO NGANG", "KÉO DỌC", "GẬP HÔNG", "SQUAT", "XOAY VÀ CHỐNG XOAY", "CORE"];
    const patEntries = patOrder
      .map((p) => [p, patternSets.get(p) || 0])
      .filter(([, v]) => v > 0);
    for (const [k, v] of patternSets.entries()) {
      if (!patOrder.includes(k) && v > 0) patEntries.push([k, v]);
    }
    const maxPat = Math.max(1, ...patEntries.map(([, v]) => v));
    const patHtml = patEntries.length
      ? patEntries
          .sort((a, b) => b[1] - a[1])
          .map(
            ([p, v]) =>
              `<div class="vol-row"><div class="vol-row-head"><span>${escapeHtml(p)}</span><b>${v} hiệp</b></div><div class="vol-bar-track"><div class="vol-bar-fill" style="width:${Math.round((v / maxPat) * 100)}%"></div></div></div>`
          )
          .join("")
      : `<p class="meta-line">Thêm bài tập để xem phân bổ nhóm chuyển động.</p>`;

    const patternsBox = $("#volPatterns");
    if (!patternsBox.dataset.titled) {
      patternsBox.dataset.titled = "1";
      patternsBox.insertAdjacentHTML("beforebegin", '<h3 style="margin:16px 0 8px;font-size:14px;font-weight:600">Mẫu chuyển động (tuần)</h3>');
    }
    patternsBox.innerHTML = patHtml;

    // Muscle bars (top 8)
    const musSorted = Array.from(muscleSets.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const maxMus = Math.max(1, ...musSorted.map(([, v]) => v));
    const musHtml = musSorted.length
      ? musSorted
          .map(([name, v]) => {
            const cls = v < 8 ? "low" : v <= 22 ? "opt" : "high";
            return `<div class="vol-row"><div class="vol-row-head"><span>${escapeHtml(name)}</span><b>${v.toFixed(v % 1 ? 1 : 0)} hiệp</b></div><div class="vol-bar-track"><div class="vol-bar-fill ${cls}" style="width:${Math.min(100, Math.round((v / maxMus) * 100))}%"></div></div></div>`;
          })
          .join("")
      : `<p class="meta-line">Chưa có dữ liệu cơ chính.</p>`;
    $("#volMuscles").innerHTML = musHtml;

    // Biomechanical balance cues
    const pushSets = (patternSets.get("ĐẨY NGANG") || 0) + (patternSets.get("ĐẨY DỌC") || 0);
    const pullSets = (patternSets.get("KÉO NGANG") || 0) + (patternSets.get("KÉO DỌC") || 0);
    const squatSets = (patternSets.get("SQUAT") || 0) + (patternSets.get("GẬP HÔNG") || 0);
    const coreSets = (patternSets.get("CORE") || 0) + (patternSets.get("XOAY VÀ CHỐNG XOAY") || 0);

    const cues = [];
    if (totalEx === 0) {
      cues.push({ cls: "warn", text: "Giáo án đang trống. Hãy chọn một mẫu giáo án chuẩn hoặc thêm bài tập từ kho bên dưới." });
    } else {
      if (pushSets === 0 || pullSets === 0) {
        cues.push({ cls: "warn", text: "Nên cân bằng cả nhóm Đẩy và Kéo để bảo vệ khớp vai và tư thế." });
      } else {
        const ratio = pushSets / pullSets;
        if (ratio > 1.6) {
          cues.push({ cls: "warn", text: `Khối lượng Đẩy (${pushSets} hiệp) đang cao hơn Kéo (${pullSets} hiệp) ${ratio.toFixed(1)} lần. Nên thêm kéo ngang hoặc kéo dọc.` });
        } else if (ratio < 0.6) {
          cues.push({ cls: "warn", text: `Khối lượng Kéo (${pullSets} hiệp) đang vượt Đẩy (${pushSets} hiệp). Cân nhắc tăng đẩy ngực hoặc đẩy vai.` });
        } else {
          cues.push({ cls: "ok", text: `Tỉ lệ Đẩy / Kéo cân đối (${pushSets} : ${pullSets} hiệp).` });
        }
      }

      if (squatSets < 6) {
        cues.push({ cls: "warn", text: `Thân dưới mới có ${squatSets} hiệp Squat / Gập hông. Nên nâng lên tối thiểu 8-12 hiệp mỗi tuần.` });
      } else {
        cues.push({ cls: "ok", text: `Thân dưới đạt ${squatSets} hiệp Squat / Gập hông mỗi tuần.` });
      }

      if (coreSets === 0 && totalSets >= 12) {
        cues.push({ cls: "warn", text: "Chưa có bài Core hoặc chống xoay. Thêm 3-6 hiệp Plank / Dead bug mỗi tuần để ổn định cột sống." });
      } else if (coreSets > 0) {
        cues.push({ cls: "ok", text: `Đã có ${coreSets} hiệp Core và chống xoay ổn định thân.` });
      }

      if (totalSets >= 18) {
        cues.push({ cls: "ok", text: "Tổng khối lượng phù hợp phạm vi tăng cơ 10-20 hiệp mỗi nhóm cơ lớn theo M.A.X. Muscle Plan 2.0." });
      }
    }

    $("#balList").innerHTML = cues
      .map((c) => `<div class="bal-item ${c.cls}">${escapeHtml(c.text)}</div>`)
      .join("");
  }

  function renderPicker() {
    const q = ($("#pickerSearch")?.value || "").trim().toLowerCase();
    const grp = $("#pickerGroup")?.value || "";
    const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").toLowerCase();

    const filtered = state.bais.filter((item) => {
      if (grp) {
        const g = item.info?.nhom?.cd || "Khác";
        if (g !== grp) return false;
      }
      if (!q) return true;
      const hay = norm(`${item.ten} ${item.en} ${item.slug}`);
      return norm(q).split(/\s+/).every((tok) => hay.includes(tok));
    });

    $("#pickerCount").textContent = `${filtered.length} bài`;
    const box = $("#pickerList");
    box.innerHTML = filtered
      .slice(0, 80)
      .map((item) => {
        const g = item.info?.nhom?.cd || "";
        const nh = item.info?.nhom?.nh || "";
        const slugEnc = encodeURIComponent(item.slug);
        return `<div class="pick-row">
          <div class="pick-info">
            <span class="pick-name">${escapeHtml(item.ten)}</span>
            <span class="pick-meta">${escapeHtml(g)}${nh ? ` · ${escapeHtml(nh)}` : ""}</span>
          </div>
          <div class="pick-acts">
            <a class="btn-mini" style="text-decoration:none;display:inline-flex;align-items:center" href="/?bai=${slugEnc}" target="_blank" rel="noopener">3D</a>
            <button type="button" class="btn-mini" data-pick-slug="${escapeHtml(item.slug)}">+ Thêm</button>
          </div>
        </div>`;
      })
      .join("");

    box.querySelectorAll("[data-pick-slug]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slug = btn.dataset.pickSlug;
        const name = state.baiMap[slug]?.ten || slug;
        const day = state.plan.days[state.activeDayIdx];
        day.rest = false;
        day.exercises.push({
          uid: uid("ex"),
          slug,
          name,
          sets: 3,
          reps: "8-12",
          rest: 90,
          note: "",
          done: false,
        });
        savePlan();
        renderAll();
        AP.showToast(`Đã thêm ${name} vào ${AP.DAY_LABELS[state.activeDayIdx]}`);
      });
    });
  }

  function buildZaloText() {
    const p = state.plan;
    const lines = [];
    lines.push(`GIÁO ÁN TẬP LUYỆN 7 NGÀY · ANATOMYPT 3D`);
    if (p.trainee) lines.push(`Học viên / Giáo án: ${p.trainee}`);
    lines.push(`Mục tiêu: ${state.goalText[p.goal] || "Tăng cơ"}`);
    lines.push("");

    p.days.forEach((day, idx) => {
      lines.push(`■ ${AP.DAY_LABELS[idx]}${day.focus ? ` · ${day.focus}` : ""}`);
      if (!day.exercises.length) {
        lines.push(day.rest ? "  Nghỉ chủ động / hồi phục" : "  Trống");
      } else {
        day.exercises.forEach((ex, i) => {
          const note = ex.note ? ` (${ex.note})` : "";
          lines.push(`  ${i + 1}. ${ex.name}: ${ex.sets} hiệp x ${ex.reps}, nghỉ ${ex.rest}s${note}`);
          lines.push(`     Xem 3D: https://anatomy.brand.io.vn/?bai=${encodeURIComponent(ex.slug)}`);
        });
      }
      lines.push("");
    });
    lines.push("Xem mô hình 3D và kỹ thuật chi tiết: https://anatomy.brand.io.vn/");
    return lines.join("\n");
  }

  function updatePrintSheet() {
    const sheet = $("#printSheet");
    const p = state.plan;
    let html = `<h2 style="margin:0 0 4px">Giáo án tập 7 ngày · AnatomyPT 3D</h2>`;
    html += `<p style="margin:0 0 12px;font-size:13px">${escapeHtml(p.trainee || "Học viên")} · Mục tiêu: ${escapeHtml(state.goalText[p.goal] || "Tăng cơ")} · anatomy.brand.io.vn/lich-tap.html</p>`;
    p.days.forEach((d, idx) => {
      html += `<div class="ps-day"><h3>${AP.DAY_LABELS[idx]}${d.focus ? " · " + escapeHtml(d.focus) : ""}</h3>`;
      if (!d.exercises.length) {
        html += `<p style="margin:0;font-size:12.5px">${d.rest ? "Nghỉ chủ động / hồi phục" : "Chưa có bài tập"}</p>`;
      } else {
        html += `<table><thead><tr><th>Bài tập</th><th>Hiệp</th><th>Số lần</th><th>Nghỉ</th><th>Ghi chú kỹ thuật</th></tr></thead><tbody>`;
        d.exercises.forEach((e) => {
          html += `<tr><td>${escapeHtml(e.name)}</td><td>${e.sets}</td><td>${escapeHtml(e.reps)}</td><td>${e.rest}s</td><td>${escapeHtml(e.note)}</td></tr>`;
        });
        html += `</tbody></table>`;
      }
      html += `</div>`;
    });
    sheet.innerHTML = html;
  }

  function renderAll() {
    const traineeInp = $("#planTrainee");
    if (document.activeElement !== traineeInp) traineeInp.value = state.plan.trainee || "";
    $("#planGoal").value = state.plan.goal || "hypertrophy";
    renderDayStrip();
    renderActiveDay();
    renderProgress();
    renderVolumeAnalytics();
    renderPicker();
    updatePrintSheet();
  }

  async function copyText(text) {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }

  function wireControls() {
    $("#planTrainee").addEventListener("input", (e) => {
      state.plan.trainee = e.target.value.slice(0, 80);
      savePlan();
    });
    $("#planGoal").addEventListener("change", (e) => {
      state.plan.goal = e.target.value;
      savePlan();
    });
    $("#dayFocusInput").addEventListener("input", (e) => {
      state.plan.days[state.activeDayIdx].focus = e.target.value.slice(0, 80);
      savePlan();
      renderDayStrip();
    });
    $("#dayRestCheck").addEventListener("change", (e) => {
      state.plan.days[state.activeDayIdx].rest = e.target.checked;
      savePlan();
      renderDayStrip();
      renderActiveDay();
    });

    $$("[data-tmpl]").forEach((btn) => {
      btn.addEventListener("click", () => applyTemplate(btn.dataset.tmpl));
    });

    $("#btnCopyZalo").addEventListener("click", async () => {
      const txt = buildZaloText();
      try {
        await copyText(txt);
        AP.showToast("Đã sao chép giáo án dạng tin nhắn Zalo");
      } catch (_) {
        AP.showToast("Không thể tự sao chép, hãy thử lại");
      }
    });

    $("#btnShareLink").addEventListener("click", async () => {
      const enc = AP.encodeShare(state.plan);
      const shareUrl = `${location.origin}${location.pathname}#plan=${enc}`;
      location.hash = `plan=${enc}`;
      try {
        await copyText(shareUrl);
        AP.showToast("Đã tạo và sao chép link chia sẻ giáo án");
      } catch (_) {
        AP.showToast("Đã tạo link chia sẻ trong thanh địa chỉ");
      }
    });

    $("#btnPrint").addEventListener("click", () => {
      window.print();
    });

    $("#btnClear").addEventListener("click", () => {
      if (!window.confirm("Xóa toàn bộ 7 ngày để bắt đầu lại từ đầu?")) return;
      state.plan = AP.emptyPlan();
      savePlan();
      renderAll();
      AP.showToast("Đã xóa sạch tuần");
    });

    $("#btnCheckinToday")?.addEventListener("click", () => {
      const todayId = AP.getTodayDayId();
      const res = AP.toggleDayCheckin(todayId);
      renderProgress();
      renderDayStrip();
      const st = AP.computeStreaks(res.progress);
      if (res.checkedIn) {
        AP.showToast(`Đã check-in hôm nay · Chuỗi ${st.current} ngày`);
      } else {
        AP.showToast(`Đã bỏ check-in hôm nay · Chuỗi ${st.current} ngày`);
      }
    });

    $("#btnDayCheckin")?.addEventListener("click", () => {
      const day = state.plan.days[state.activeDayIdx];
      const res = AP.toggleDayCheckin(day.id);
      renderProgress();
      renderDayStrip();
      const st = AP.computeStreaks(res.progress);
      if (res.checkedIn) {
        AP.showToast(`Đã check-in ${AP.DAY_LABELS[state.activeDayIdx]} · Chuỗi ${st.current} ngày`);
      } else {
        AP.showToast(`Đã bỏ check-in ${AP.DAY_LABELS[state.activeDayIdx]}`);
      }
    });

    $("#btnNewWeek")?.addEventListener("click", () => {
      if (!window.confirm("Bắt đầu tuần mới? Trạng thái hoàn thành bài tập sẽ đặt lại, còn lịch sử tuần trước được giữ nguyên.")) return;
      AP.syncWeekSnapshot(state.plan);
      for (const d of state.plan.days) {
        for (const ex of d.exercises) ex.done = false;
      }
      savePlan();
      renderAll();
      AP.showToast("Đã bắt đầu tuần mới, lịch sử tuần trước được lưu lại");
    });

    $("#pickerSearch").addEventListener("input", renderPicker);
    $("#pickerGroup").addEventListener("change", renderPicker);
  }

  async function init() {
    wireControls();
    try {
      const [tapRes, dlRes] = await Promise.all([
        fetch("/data/tap.json"),
        fetch("/data/dl.json"),
      ]);
      const tap = await tapRes.json();
      const dl = await dlRes.json();
      state.baiMap = tap.bai || {};
      state.dlMap = dl || {};

      const groupsSet = new Set();
      state.bais = Object.entries(state.baiMap)
        .map(([slug, info]) => {
          const g = info?.nhom?.cd || "Khác";
          groupsSet.add(g);
          return { slug, ten: info?.ten || slug, en: info?.en || "", info };
        })
        .sort((a, b) => (a.info?.nhom?.so ?? 999) - (b.info?.nhom?.so ?? 999) || a.slug.localeCompare(b.slug));

      const sel = $("#pickerGroup");
      Array.from(groupsSet).forEach((g) => {
        const opt = document.createElement("option");
        opt.value = g;
        opt.textContent = g;
        sel.appendChild(opt);
      });

      // Apply template from #tmpl=<key> when arriving from beginner roadmap
      const tm = location.hash.match(/^#tmpl=([a-z_]+)$/);
      if (tm && TEMPLATES[tm[1]]) {
        applyTemplate(tm[1], true);
        try { history.replaceState(null, "", location.pathname + location.search); } catch (_) {}
      } else {
        // Import from share hash if present
        const m = location.hash.match(/^#plan=(.+)$/);
        if (m) {
        try {
          state.plan = AP.decodeShare(m[1], state.baiMap);
          savePlan();
          setTimeout(() => AP.showToast("Đã nhập lộ trình chia sẻ từ liên kết"), 250);
        } catch (_) {
          AP.showToast("Liên kết chia sẻ không hợp lệ, giữ lịch hiện tại");
        }
        } else {
          AP.syncWeekSnapshot(state.plan);
        }
      }

      renderAll();
      window.__planBuilderReady = true;
    } catch (err) {
      console.error(err);
      $("#dayExerciseList").innerHTML = `<div class="empty-day"><b>Không tải được dữ liệu bài tập</b>Vui lòng tải lại trang để thử lại.</div>`;
    }
  }

  init();
})();
