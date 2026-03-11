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

  // Background
  ctx.fillStyle = '#f4ede0';
  ctx.fillRect(0, 0, CW, CH);

  // Borders
  ctx.strokeStyle = 'rgba(160,130,80,0.3)'; ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, CW - 24, CH - 24);
  ctx.strokeStyle = 'rgba(160,130,80,0.12)'; ctx.lineWidth = 0.5;
  ctx.strokeRect(18, 18, CW - 36, CH - 36);

  // Atlas title
  ctx.font = '9px monospace';
  ctx.fillStyle = 'rgba(140,110,70,0.5)';
  ctx.textAlign = 'center';
  ctx.fillText('ATLAS DOS LOCAIS QUE (PROVAVELMENTE) NAO EXISTEM', CW / 2, 45);

  // Illustration area
  const illX = 40, illY = 75, illW = 260, illH = 340;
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
      ctx.roundRect(illX, illY, illW, illH, 6);
      ctx.clip();
      const scale = Math.max(illW / img.width, illH / img.height);
      const dx = illX + (illW - img.width * scale) / 2;
      const dy = illY + (illH - img.height * scale) / 2;
      ctx.drawImage(img, dx, dy, img.width * scale, img.height * scale);
      ctx.restore();
    } catch {
      // fallback
    }
    ctx.strokeStyle = 'rgba(160,130,80,0.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(illX, illY, illW, illH, 6); ctx.stroke();
  } else {
    // Hatching fallback
    ctx.save();
    ctx.beginPath(); ctx.roundRect(illX, illY, illW, illH, 6); ctx.clip();
    ctx.strokeStyle = 'rgba(160,130,80,0.08)'; ctx.lineWidth = 0.5;
    for (let i = 0; i < illW + illH; i += 8) {
      ctx.beginPath();
      ctx.moveTo(illX + Math.min(i, illW), illY + Math.max(0, i - illW));
      ctx.lineTo(illX + Math.max(0, i - illH), illY + Math.min(i, illH));
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(160,130,80,0.2)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(illX, illY, illW, illH, 6); ctx.stroke();
    ctx.font = 'italic 12px Georgia, serif';
    ctx.fillStyle = 'rgba(140,110,70,0.3)'; ctx.textAlign = 'center';
    ctx.fillText('(sem ilustracao)', illX + illW / 2, illY + illH / 2);
  }

  // City info — right side
  const textX = 330;
  ctx.textAlign = 'left';

  ctx.font = 'italic 28px Georgia, serif';
  ctx.fillStyle = '#3a2510';
  ctx.fillText(cityName, textX, 110);

  const typeLabels = { capital: 'Capital', city: 'Cidade', town: 'Vila' };
  ctx.font = '10px Georgia, serif';
  ctx.fillStyle = 'rgba(140,110,70,0.5)';
  ctx.fillText(`${typeLabels[cityType] || cityType} · ${biome}`, textX, 135);

  // Separator
  ctx.strokeStyle = 'rgba(160,130,80,0.2)'; ctx.lineWidth = 0.5;
  ctx.beginPath(); ctx.moveTo(textX, 150); ctx.lineTo(textX + 420, 150); ctx.stroke();

  // Field guide summary
  const items = entry.fieldGuide.items;
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = '#5a3818';
  ctx.fillText(`Guia de Campo: ${items.length} registro${items.length !== 1 ? 's' : ''}`, textX, 175);

  const floraC = items.filter(i => i.kind === 'flora').length;
  const faunaC = items.filter(i => i.kind === 'fauna').length;
  const phenomC = items.filter(i => i.kind === 'phenomenon').length;
  const parts = [];
  if (floraC) parts.push(`Flora: ${floraC}`);
  if (faunaC) parts.push(`Fauna: ${faunaC}`);
  if (phenomC) parts.push(`Fenomenos: ${phenomC}`);
  if (parts.length > 0) {
    ctx.font = '10px Georgia, serif';
    ctx.fillStyle = 'rgba(100,75,45,0.5)';
    ctx.fillText(parts.join(' · '), textX, 195);
  }

  // First field guide item
  let nextY = 225;
  if (items.length > 0) {
    const first = items[0];
    ctx.font = 'italic 14px Georgia, serif';
    ctx.fillStyle = '#5a3818';
    ctx.fillText(truncate(first.title || '(sem titulo)', 40), textX, nextY);
    nextY += 22;
    if (first.body) {
      ctx.font = '11px Georgia, serif';
      ctx.fillStyle = 'rgba(100,75,45,0.6)';
      nextY = wrapText(ctx, truncate(first.body, 200), textX, nextY, 420, 16, 4);
      nextY += 8;
    }
  }

  // Dossier notes
  if (entry.dossier.notes) {
    ctx.strokeStyle = 'rgba(160,130,80,0.12)'; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(textX, nextY); ctx.lineTo(textX + 420, nextY); ctx.stroke();
    nextY += 16;
    ctx.font = 'italic 11px Georgia, serif';
    ctx.fillStyle = 'rgba(100,75,45,0.45)';
    wrapText(ctx, truncate(entry.dossier.notes, 180), textX, nextY, 420, 15, 3);
  }

  // Footer
  ctx.font = '9px monospace';
  ctx.fillStyle = 'rgba(140,110,70,0.3)';
  ctx.textAlign = 'center';
  const seedHex = worldSeed.toString(16).toUpperCase().padStart(6, '0');
  ctx.fillText(`SEED: ${seedHex} · ${worldName} · ${cityName}`, CW / 2, CH - 28);

  // Corner stamp
  ctx.font = '24px Georgia, serif';
  ctx.fillStyle = 'rgba(160,100,30,0.12)';
  ctx.textAlign = 'right';
  ctx.fillText('◆', CW - 30, CH - 22);

  // Download
  const link = document.createElement('a');
  link.download = `${cityName.toLowerCase().replace(/\s+/g, '-')}-postal.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
