const canvas = document.getElementById("radarCanvas");
const ctx = canvas.getContext("2d");
const connectBtn = document.getElementById("connectBtn");
const statusEl = document.getElementById("status");

const MIN_RANGE_CM = 1;
const MAX_RANGE_CM = 20;
let targetAngle = 0;
let smoothAngle = 0;
let dir = 5;
let distance = 0;
let buffer = "";
let port;
let reader;
const detections = []; // { angle, distance, createdAt }

connectBtn.addEventListener("click", async () => {
  if (!("serial" in navigator)) {
    statusEl.textContent = "Web Serial not supported. Use Chrome or Edge.";
    return;
  }

  try {
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: 9600 });
    statusEl.textContent = "Connected (9600 baud)";
    connectBtn.disabled = true;
    readSerialLoop();
  } catch (err) {
    console.error("Serial connection error:", err);
    statusEl.textContent = `Failed: ${err.message || err}`;
  }
});

async function readSerialLoop() {
  const decoder = new TextDecoder();
  while (port.readable) {
    reader = port.readable.getReader();
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) {
          const chunk = decoder.decode(value, { stream: true });
          buffer += chunk;
          processBuffer();
        }
      }
    } catch (err) {
      console.error("Serial read error:", err);
      statusEl.textContent = `Read error: ${err.message || err}`;
    } finally {
      reader.releaseLock();
    }
  }
}

function stepAngle() {
  targetAngle += dir;
  if (targetAngle >= 180) {
    targetAngle = 180;
    dir = -5;
  } else if (targetAngle <= 0) {
    targetAngle = 0;
    dir = 5;
  }
}

function isInRange(dist) {
  return dist >= MIN_RANGE_CM && dist <= MAX_RANGE_CM;
}

function recordDetection(ang, dist) {
  if (!isInRange(dist)) {
    return;
  }

  detections.push({
    angle: ang,
    distance: dist,
    createdAt: performance.now()
  });
  if (detections.length > 120) {
    detections.shift();
  }
}

function processBuffer() {
  let dotIndex;
  while ((dotIndex = buffer.indexOf(".")) !== -1) {
    const beforeDot = buffer.slice(0, dotIndex).trim();
    const afterDot = buffer.slice(dotIndex + 1);

    if (beforeDot.includes(",")) {
      const parts = beforeDot.split(",");
      if (parts.length === 2) {
        const parsedAngle = parseFloat(parts[0]);
        const parsedDist = parseFloat(parts[1]);
        if (!Number.isNaN(parsedAngle) && !Number.isNaN(parsedDist)) {
          targetAngle = Math.max(0, Math.min(180, parsedAngle));
          distance = parsedDist;
          recordDetection(targetAngle, distance);
        }
      }
      buffer = afterDot;
    } else {
      const parsedDist = parseFloat(beforeDot);
      if (!Number.isNaN(parsedDist)) {
        distance = parsedDist;
        stepAngle();
        recordDetection(targetAngle, distance);
      }
      buffer = afterDot;
    }
  }

  const tokens = buffer.split(/[\s\r\n]+/);
  if (tokens.length > 1) {
    buffer = tokens.pop();
    for (const token of tokens) {
      const cleaned = token.trim();
      if (!cleaned || cleaned.includes(",")) continue;
      const num = parseFloat(cleaned);
      if (!Number.isNaN(num) && String(num) === cleaned) {
        distance = num;
        stepAngle();
        recordDetection(targetAngle, distance);
      }
    }
  }
}

function drawRedBlock(det, maxRadius, now) {
  const ageMs = now - det.createdAt;
  const maxAgeMs = 1800;
  if (ageMs >= maxAgeMs) return false;

  const alpha = Math.max(0.15, 1 - ageMs / maxAgeMs);
  const halfSpanDeg = 4;
  const radStart = (Math.max(0, det.angle - halfSpanDeg) * Math.PI) / 180;
  const radEnd = (Math.min(180, det.angle + halfSpanDeg) * Math.PI) / 180;

  const centerR = (det.distance / MAX_RANGE_CM) * maxRadius;
  const blockThicknessPx = 14;
  const innerR = Math.max(4, centerR - blockThicknessPx / 2);
  const outerR = Math.min(maxRadius, centerR + blockThicknessPx / 2);

  ctx.save();
  ctx.scale(1, -1);

  ctx.beginPath();
  ctx.arc(0, 0, outerR, radStart, radEnd, false);
  ctx.arc(0, 0, innerR, radEnd, radStart, true);
  ctx.closePath();

  ctx.fillStyle = `rgba(255, 24, 24, ${alpha.toFixed(2)})`;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = `rgba(255, 90, 90, ${(alpha * 0.9).toFixed(2)})`;
  ctx.stroke();

  ctx.restore();
  return true;
}

function drawRadar(now = performance.now()) {
  const cx = canvas.width / 2;
  const cy = canvas.height - 70;
  const maxRadius = Math.min(canvas.width * 0.44, canvas.height - 110);

  smoothAngle += (targetAngle - smoothAngle) * 0.22;

  ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(cx, cy);

  // Range rings (25%, 50%, 75%, 100% of MAX_RANGE_CM)
  ctx.strokeStyle = "rgba(98, 245, 31, 0.55)";
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 4; i++) {
    const r = (maxRadius * i) / 4;
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#62f51f";
    ctx.font = "14px monospace";
    const labelCm = Math.round((MAX_RANGE_CM * i) / 4);
    ctx.fillText(`${labelCm} cm`, r - 42, -6);
  }

  // Angle lines every 30 degrees
  for (let deg = 0; deg <= 180; deg += 30) {
    const rad = (deg * Math.PI) / 180;
    const x = Math.cos(rad) * maxRadius;
    const y = -Math.sin(rad) * maxRadius;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(x, y);
    ctx.stroke();

    ctx.fillStyle = "#62f51f";
    ctx.font = "14px monospace";
    ctx.fillText(`${deg}°`, x * 1.04 - 12, y * 1.04);
  }

  // Draw red detection blocks and prune expired ones
  for (let i = detections.length - 1; i >= 0; i--) {
    const keep = drawRedBlock(detections[i], maxRadius, now);
    if (!keep) {
      detections.splice(i, 1);
    }
  }

  // Sweeping green radar beam
  const sweepRad = (smoothAngle * Math.PI) / 180;
  ctx.strokeStyle = "#32fa3c";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(sweepRad) * maxRadius, -Math.sin(sweepRad) * maxRadius);
  ctx.stroke();

  ctx.restore();

  // Bottom HUD readout
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, canvas.height - 42, canvas.width, 42);
  ctx.fillStyle = "#62f51f";
  ctx.font = "20px monospace";
  const distText = isInRange(distance)
    ? `${distance.toFixed(1)} cm`
    : "Out of Range / None";
  ctx.fillText(`Angle: ${Math.round(smoothAngle)}°`, 30, canvas.height - 14);
  ctx.fillText(`Distance: ${distText}`, 260, canvas.height - 14);

  requestAnimationFrame(drawRadar);
}

requestAnimationFrame(drawRadar);
