function truncate(str, maxLen) {
  if (!str) return '';
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 3) + '...';
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = text.split(' ');
  let line = '', currentY = y, lines = 0;
  for (const word of words) {
    const testLine = line + (line ? ' ' : '') + word;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lines++;
      if (lines > maxLines) return currentY;
      ctx.fillText(line, x, currentY);
      line = word;
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) { ctx.fillText(line, x, currentY); currentY += lineHeight; }
  return currentY;
}

export async function downloadEntryCard({ cityName, cityType, biome, entry, worldSeed, worldName }) {
  const CW = 800, CH = 520;
  const canvas = document.createElement('canvas');
  canvas.width = CW; canvas.height = CH;
  const ctx = canvas.getContext('2d');

  // Background — bright white
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CW, CH);

  // Bold borders — thick black cartoon outline
  ctx.strokeStyle = '#222'; ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, CW - 16, CH - 16);
  ctx.strokeStyle = '#FFB830'; ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, CW - 28, CH - 28);

  // Atlas title — bold red
  ctx.font = "bold 10px 'Comic Sans MS', cursive, sans-serif";
  ctx.fillStyle = '#CC3333';
  ctx.textAlign = 'center';
  ctx.fillText('★ ATLAS DOS LOCAIS QUE (PROVAVELMENTE) NAO EXISTEM ★', CW / 2, 42);

  // Illustration area
  const illX = 40, illY = 70, illW = 260, illH = 340;
  if (entry.illustrations.length > 0) {
    try {
      const img = new Image();
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
        img.src = entry.illustrations[0].dataUrl;
      });
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(illX, illY, illW, illH, 10);
      ctx.clip();
      const scale = Math.max(illW / img.width, illH / img.height);
      const dx = illX + (illW - img.width * scale) / 2;
      const dy = illY + (illH - img.height * scale) / 2;
      ctx.drawImage(img, dx, dy, img.width * scale, img.height * scale);
      ctx.restore();
    } catch {
      // fallback
    }
    ctx.strokeStyle = '#222'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(illX, illY, illW, illH, 10); ctx.stroke();
  } else {
    // Colorful hatching fallback
    ctx.save();
    ctx.beginPath(); ctx.roundRect(illX, illY, illW, illH, 10); ctx.clip();
    ctx.fillStyle = '#F0F5FA';
    ctx.fillRect(illX, illY, illW, illH);
    ctx.strokeStyle = 'rgba(100,150,220,0.15)'; ctx.lineWidth = 1;
    for (let i = 0; i < illW + illH; i += 10) {
      ctx.beginPath();
      ctx.moveTo(illX + Math.min(i, illW), illY + Math.max(0, i - illW));
      ctx.lineTo(illX + Math.max(0, i - illH), illY + Math.min(i, illH));
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(illX, illY, illW, illH, 10); ctx.stroke();
    ctx.font = "bold 14px 'Comic Sans MS', cursive";
    ctx.fillStyle = '#BBB'; ctx.textAlign = 'center';
    ctx.fillText('(sem ilustracao)', illX + illW / 2, illY + illH / 2);
  }

  // City info — right side
  const textX = 330;
  ctx.textAlign = 'left';

  ctx.font = "bold 30px 'Comic Sans MS', cursive";
  ctx.fillStyle = '#222';
  ctx.fillText(cityName, textX, 110);

  const typeLabels = { capital: 'Capital', city: 'Cidade', town: 'Vila' };
  ctx.font = "bold 11px 'Comic Sans MS', cursive";
  ctx.fillStyle = '#888';
  ctx.fillText(`${typeLabels[cityType] || cityType} · ${biome}`, textX, 135);

  // Separator — colorful line
  ctx.strokeStyle = '#FFB830'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(textX, 148); ctx.lineTo(textX + 420, 148); ctx.stroke();

  // Field guide summary
  const items = entry.fieldGuide.items;
  ctx.font = "bold 13px 'Comic Sans MS', cursive";
  ctx.fillStyle = '#2EA84A';
  ctx.fillText(`Guia de Campo: ${items.length} registro${items.length !== 1 ? 's' : ''}`, textX, 175);

  const floraC = items.filter(i => i.kind === 'flora').length;
  const faunaC = items.filter(i => i.kind === 'fauna').length;
  const phenomC = items.filter(i => i.kind === 'phenomenon').length;
  const parts = [];
  if (floraC) parts.push(`Flora: ${floraC}`);
  if (faunaC) parts.push(`Fauna: ${faunaC}`);
  if (phenomC) parts.push(`Fenomenos: ${phenomC}`);
  if (parts.length > 0) {
    ctx.font = "bold 10px 'Comic Sans MS', cursive";
    ctx.fillStyle = '#888';
    ctx.fillText(parts.join(' · '), textX, 195);
  }

  // First field guide item
  let nextY = 225;
  if (items.length > 0) {
    const first = items[0];
    ctx.font = "bold 15px 'Comic Sans MS', cursive";
    ctx.fillStyle = '#222';
    ctx.fillText(truncate(first.title || '(sem titulo)', 40), textX, nextY);
    nextY += 22;
    if (first.body) {
      ctx.font = "12px 'Comic Sans MS', cursive";
      ctx.fillStyle = '#666';
      nextY = wrapText(ctx, truncate(first.body, 200), textX, nextY, 420, 17, 4);
      nextY += 8;
    }
  }

  // Dossier notes
  if (entry.dossier.notes) {
    ctx.strokeStyle = '#EEE'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(textX, nextY); ctx.lineTo(textX + 420, nextY); ctx.stroke();
    nextY += 16;
    ctx.font = "12px 'Comic Sans MS', cursive";
    ctx.fillStyle = '#999';
    wrapText(ctx, truncate(entry.dossier.notes, 180), textX, nextY, 420, 16, 3);
  }

  // Footer — bold
  ctx.font = "bold 10px monospace";
  ctx.fillStyle = '#BBB';
  ctx.textAlign = 'center';
  const seedHex = worldSeed.toString(16).toUpperCase().padStart(6, '0');
  ctx.fillText(`SEED: ${seedHex} · ${worldName} · ${cityName}`, CW / 2, CH - 28);

  // Corner stamp — red star
  ctx.font = "bold 26px 'Comic Sans MS', cursive";
  ctx.fillStyle = '#FF4D4D';
  ctx.textAlign = 'right';
  ctx.fillText('★', CW - 28, CH - 20);

  // Download
  const link = document.createElement('a');
  link.download = `${cityName.toLowerCase().replace(/\s+/g, '-')}-postal.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
