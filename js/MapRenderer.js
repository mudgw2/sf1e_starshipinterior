const MapRenderer = {
    roomColors: {
        bridge:          { border: '#22d3ee', fill: 'rgba(34,211,238,0.18)',  floor: '#0c4a6e', accent: '#67e8f9' },
        power_core:      { border: '#ef4444', fill: 'rgba(239,68,68,0.18)',   floor: '#7f1d1d', accent: '#fca5a5' },
        engine:          { border: '#ef4444', fill: 'rgba(239,68,68,0.18)',   floor: '#7f1d1d', accent: '#fca5a5' },
        engineering:     { border: '#f87171', fill: 'rgba(248,113,113,0.14)', floor: '#7f1d1d', accent: '#fca5a5' },
        thrusters_primer:{ border: '#fb7185', fill: 'rgba(251,113,133,0.16)', floor: '#881337', accent: '#fda4af' },
        computer_core:   { border: '#a78bfa', fill: 'rgba(167,139,250,0.14)', floor: '#312e81', accent: '#c4b5fd' },
        crew_quarters:   { border: '#f472b6', fill: 'rgba(244,114,182,0.12)', floor: '#831843', accent: '#f9a8d4' },
        mess_hall:       { border: '#fb923c', fill: 'rgba(251,146,60,0.12)',  floor: '#7c2d12', accent: '#fdba74' },
        medical_bay:     { border: '#34d399', fill: 'rgba(52,211,153,0.15)',  floor: '#064e3b', accent: '#6ee7b7' },
        armory:          { border: '#f97316', fill: 'rgba(249,115,22,0.15)',  floor: '#7c2d12', accent: '#fdba74' },
        cargo_hold:      { border: '#a78bfa', fill: 'rgba(167,139,250,0.12)', floor: '#4c1d95', accent: '#c4b5fd' },
        hangar_bay:      { border: '#60a5fa', fill: 'rgba(96,165,250,0.15)',  floor: '#1e3a5f', accent: '#93c5fd' },
        shuttle_bay:     { border: '#60a5fa', fill: 'rgba(96,165,250,0.15)',  floor: '#1e3a5f', accent: '#93c5fd' },
        vehicle_bay:     { border: '#60a5fa', fill: 'rgba(96,165,250,0.15)',  floor: '#1e3a5f', accent: '#93c5fd' },
        science_lab:     { border: '#818cf8', fill: 'rgba(129,140,248,0.15)', floor: '#312e81', accent: '#a5b4fc' },
        guest_quarters:  { border: '#e879f9', fill: 'rgba(232,121,249,0.12)', floor: '#701a75', accent: '#f0abfc' },
        recreation:      { border: '#fbbf24', fill: 'rgba(251,191,36,0.12)',  floor: '#78350f', accent: '#fcd34d' },
        brig:            { border: '#94a3b8', fill: 'rgba(148,163,184,0.12)', floor: '#334155', accent: '#cbd5e1' },
        ordinary:        { border: '#cbd5e1', fill: 'rgba(203,213,225,0.13)', floor: '#475569', accent: '#e2e8f0' },
        default:         { border: '#38bdf8', fill: 'rgba(56,189,248,0.12)',  floor: '#0c4a6e', accent: '#7dd3fc' }
    },

    getRoomColor: function(key) {
        const k = MapGeometry.normalizeKey(key);
        if (k.startsWith('optional_')) return this.roomColors.ordinary;
        if (this.roomColors[k]) return this.roomColors[k];
        if (/recreation|gym|lounge|trivid/.test(k)) return this.roomColors.recreation;
        if (/crew_quarter/.test(k)) return this.roomColors.crew_quarters;
        if (/guest|passenger/.test(k)) return this.roomColors.guest_quarters;
        if (/hangar|shuttle|vehicle|launch/.test(k)) return this.roomColors.hangar_bay;
        if (/lab|science|arcane|drift|dimensional|splicing|synthesis|workshop|magic|tech_workshop|computer/.test(k)) return this.roomColors.science_lab;
        if (/cargo|smuggling|mining|vault|recycling/.test(k)) return this.roomColors.cargo_hold;
        if (/medical|cloning/.test(k)) return this.roomColors.medical_bay;
        if (/armory|weapon/.test(k)) return this.roomColors.armory;
        if (/brig/.test(k)) return this.roomColors.brig;
        if (/mess|galley/.test(k)) return this.roomColors.mess_hall;
        if (/thrusters_primer|engineer/.test(k)) return this.roomColors.engineering;
        return this.roomColors.default;
    },

    drawFurniture: function(ctx, room, fallbackTier) {
        const k = MapGeometry.normalizeKey(room.key);
        const colors = this.getRoomColor(k);
        const { x, y, w, h } = room;
        ctx.save();
        ctx.strokeStyle = colors.accent;
        ctx.fillStyle = colors.accent;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.2;

        if (k === 'bridge') {
            ctx.strokeRect(x + w * 0.15, y + h * 0.18, 14, 10);
            ctx.strokeRect(x + w * 0.7, y + h * 0.18, 14, 10);
            ctx.strokeRect(x + w * 0.35, y + h * 0.14, 18, 12);
            ctx.beginPath();
            ctx.arc(x + w / 2, y + h * 0.42, 9, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillRect(x + 8, y + h * 0.62, w - 16, 8);
        } else if (k === 'power_core' || k === 'engine') {
            ctx.beginPath();
            ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.28, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.14, 0, Math.PI * 2);
            ctx.globalAlpha = 0.3;
            ctx.fill();
        } else if (k === 'thrusters_primer') {
            ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
            ctx.beginPath();
            ctx.arc(x + w * 0.35, y + h * 0.5, Math.min(w, h) * 0.2, 0, Math.PI * 2);
            ctx.arc(x + w * 0.68, y + h * 0.5, Math.min(w, h) * 0.16, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x + w * 0.5, y + h * 0.5);
            ctx.lineTo(x + w - 6, y + h * 0.5);
            ctx.stroke();
        } else if (/medical|cloning/.test(k)) {
            ctx.strokeRect(x + w * 0.15, y + h * 0.25, w * 0.7, h * 0.3);
            ctx.beginPath();
            ctx.moveTo(x + w / 2, y + h * 0.3); ctx.lineTo(x + w / 2, y + h * 0.5);
            ctx.moveTo(x + w * 0.35, y + h * 0.4); ctx.lineTo(x + w * 0.65, y + h * 0.4);
            ctx.stroke();
        } else if (/armory/.test(k)) {
            ctx.strokeRect(x + 6, y + 8, 10, h - 16);
            ctx.strokeRect(x + w - 16, y + 8, 10, h - 16);
        } else if (/cargo|smuggling|mining/.test(k)) {
            ctx.setLineDash([3, 2]);
            ctx.strokeRect(x + 6, y + 6, w * 0.35, h * 0.35);
            ctx.strokeRect(x + w * 0.55, y + 6, w * 0.35, h * 0.35);
            ctx.strokeRect(x + 6, y + h * 0.55, w * 0.35, h * 0.35);
            ctx.strokeRect(x + w * 0.55, y + h * 0.55, w * 0.35, h * 0.35);
            ctx.setLineDash([]);
        } else if (/hangar|shuttle|vehicle|launch/.test(k)) {
            ctx.setLineDash([6, 3]);
            ctx.strokeRect(x + w * 0.1, y + h * 0.2, w * 0.8, h * 0.55);
            ctx.setLineDash([]);
        } else if (/lab|science|workshop|arcane|drift|synthesis|splicing/.test(k)) {
            ctx.strokeRect(x + 6, y + h * 0.15, w * 0.4, h * 0.3);
            ctx.strokeRect(x + w * 0.55, y + h * 0.15, w * 0.35, h * 0.5);
        } else if (/crew_quarter/.test(k)) {
            const tier = room.crewQuartersTier || MapGeometry.normalizeKey(fallbackTier || 'good');
            if (tier === 'good') {
                const dormW = w * 0.42;
                const bathX = x + dormW + 4;
                const bathW = w * 0.24;
                const galleyX = bathX + bathW + 4;
                const galleyW = Math.max(12, x + w - galleyX - 4);

                ctx.setLineDash([2, 2]);
                ctx.strokeRect(x + 4, y + 4, Math.max(12, dormW - 4), h - 8);
                ctx.strokeRect(bathX, y + 4, Math.max(10, bathW - 2), h - 8);
                ctx.strokeRect(galleyX, y + 4, galleyW, h - 8);
                ctx.setLineDash([]);

                const bedW = Math.max(8, (dormW - 14) * 0.55);
                const closetW = Math.max(4, (dormW - 14) * 0.3);
                const rows = 2;
                for (let r = 0; r < rows; r++) {
                    const ry = y + 8 + r * ((h - 16) / rows);
                    const rh = Math.max(8, ((h - 16) / rows) - 4);
                    ctx.strokeRect(x + 7, ry, bedW, rh);
                    ctx.fillRect(x + 7 + bedW + 2, ry, closetW, rh * 0.65);
                }

                const bathInnerY = y + 8;
                const bathInnerH = Math.max(12, h - 16);
                ctx.strokeRect(bathX + 3, bathInnerY, Math.max(6, bathW - 8), bathInnerH * 0.45);
                for (let s = 0; s < 2; s++) {
                    ctx.beginPath();
                    ctx.arc(bathX + 7 + s * 7, bathInnerY + bathInnerH * 0.22, 2.2, 0, Math.PI * 2);
                    ctx.stroke();
                }
                ctx.strokeRect(bathX + 3, bathInnerY + bathInnerH * 0.55, Math.max(6, bathW - 8), bathInnerH * 0.4);

                ctx.strokeRect(galleyX + 3, y + 8, Math.max(6, galleyW - 6), (h - 16) * 0.45);
                ctx.fillRect(galleyX + 3, y + h * 0.58, Math.max(6, galleyW - 6), Math.max(5, (h - 16) * 0.3));
            } else {
                const bunks = Math.max(1, Math.floor(w / 28));
                for (let i = 0; i < bunks; i++) {
                    ctx.strokeRect(x + 6 + i * 26, y + h * 0.2, 20, h * 0.25);
                    ctx.strokeRect(x + 6 + i * 26, y + h * 0.55, 20, h * 0.25);
                }
            }
        } else if (/optional_(captains_quarters|officer_quarters)/.test(k)) {
            // Private quarters: bed, bedside unit, and wardrobe.
            const bedW = Math.min(w * 0.52, 30);
            const bedH = Math.min(h * 0.58, 42);
            ctx.strokeRect(x + 7, y + 7, bedW, bedH);
            ctx.strokeRect(x + 7, y + 7, bedW, 8);
            ctx.strokeRect(x + w - 18, y + 7, 11, h - 14);
            ctx.strokeRect(x + w - 22, y + h - 22, 15, 15);
        } else if (/optional_washroom/.test(k)) {
            // Compact washroom fixtures: shower, basin, and toilet.
            const fixture = Math.min(w, h) * 0.32;
            ctx.strokeRect(x + 6, y + 6, fixture, fixture);
            ctx.beginPath();
            ctx.arc(x + w - fixture * 0.65 - 6, y + fixture * 0.55 + 6, fixture * 0.22, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeRect(x + 6, y + h - fixture - 6, fixture, fixture);
            ctx.beginPath();
            ctx.arc(x + 6 + fixture / 2, y + h - fixture / 2 - 6, fixture * 0.18, 0, Math.PI * 2);
            ctx.stroke();
        } else if (/optional_(utility_room|storage_room)/.test(k)) {
            // Wall-mounted storage and utility shelving leave the center clear.
            const shelfW = Math.max(10, w * 0.68);
            ctx.strokeRect(x + 6, y + 6, shelfW, 10);
            ctx.strokeRect(x + 6, y + h - 16, shelfW, 10);
            ctx.beginPath();
            ctx.moveTo(x + 10, y + 11); ctx.lineTo(x + shelfW + 2, y + 11);
            ctx.moveTo(x + 10, y + h - 11); ctx.lineTo(x + shelfW + 2, y + h - 11);
            ctx.stroke();
        } else if (/optional_observation_lounge/.test(k)) {
            // Seating faces a broad observation window along the outer wall.
            ctx.strokeRect(x + w * 0.16, y + 6, w * 0.68, 5);
            ctx.strokeRect(x + w * 0.2, y + h * 0.42, w * 0.6, h * 0.22);
            ctx.strokeRect(x + w * 0.25, y + h * 0.7, w * 0.18, h * 0.12);
            ctx.strokeRect(x + w * 0.57, y + h * 0.7, w * 0.18, h * 0.12);
        } else if (/guest|passenger|recreation|gym|lounge/.test(k)) {
            const bunks = Math.max(1, Math.floor(w / 28));
            for (let i = 0; i < bunks; i++) {
                ctx.strokeRect(x + 6 + i * 26, y + h * 0.2, 20, h * 0.25);
                ctx.strokeRect(x + 6 + i * 26, y + h * 0.55, 20, h * 0.25);
            }
        } else if (/mess|galley/.test(k)) {
            ctx.strokeRect(x + w * 0.15, y + h * 0.25, w * 0.7, h * 0.2);
            ctx.strokeRect(x + w * 0.2, y + h * 0.55, 12, 12);
            ctx.strokeRect(x + w * 0.45, y + h * 0.55, 12, 12);
            ctx.strokeRect(x + w * 0.7, y + h * 0.55, 12, 12);
        } else if (/engineer/.test(k)) {
            ctx.strokeRect(x + 6, y + h * 0.15, w * 0.35, h * 0.35);
            ctx.strokeRect(x + w * 0.5, y + h * 0.15, w * 0.4, h * 0.6);
            ctx.beginPath();
            ctx.arc(x + w * 0.25, y + h * 0.7, 8, 0, Math.PI * 2);
            ctx.stroke();
        } else if (/computer/.test(k)) {
            ctx.strokeRect(x + w * 0.15, y + h * 0.2, w * 0.7, h * 0.25);
            ctx.beginPath();
            ctx.arc(x + w / 2, y + h * 0.65, 10, 0, Math.PI * 2);
            ctx.stroke();
        } else if (/brig/.test(k)) {
            ctx.strokeRect(x + 6, y + 6, w * 0.4, h - 12);
            ctx.strokeRect(x + w * 0.55, y + 6, w * 0.4, h - 12);
            ctx.setLineDash([2, 2]);
            ctx.strokeRect(x + 10, y + 10, w * 0.3, h - 20);
            ctx.setLineDash([]);
        }
        ctx.restore();
    },

    renderToCanvas: function(mapData, opts) {
        const forExport = !!(opts && opts.forExport);
        const showHull = opts && typeof opts.showHull === 'boolean'
            ? opts.showHull
            : (mapData.showHull !== false);
        const showGrid = opts && typeof opts.showGrid === 'boolean' ? opts.showGrid : true;
        const showLabels = opts && typeof opts.showLabels === 'boolean' ? opts.showLabels : true;
        const w = mapData.canvasDimensions.width;
        const h = mapData.canvasDimensions.height;
        const dpr = 2;
        const canvas = document.createElement('canvas');
        canvas.id = 'shipRenderCanvas';
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
        canvas.style.display = 'block';

        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);

        const bg = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
        bg.addColorStop(0, '#0f172a');
        bg.addColorStop(1, '#0a0e17');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const scale = mapData.gridScale || 32;
        if (showGrid && !forExport) {
            ctx.strokeStyle = 'rgba(51,65,85,0.28)';
            ctx.lineWidth = 1;
            for (let gx = 0; gx < w; gx += scale) {
                ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
            }
            for (let gy = 0; gy < h; gy += scale) {
                ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
            }
        }

        if (showHull) {
            const f = mapData.frame;
            const padX = mapData.hullPad?.x ?? Math.max(96, Math.round(f.w * 0.42));
            const padY = mapData.hullPad?.y ?? Math.max(100, Math.round(f.h * 0.32));
            const hullPath = MapGeometry.getHullPath(mapData.size, mapData.family, mapData.archetype);
            ctx.save();
            ctx.translate(f.x - padX, f.y - padY);
            ctx.scale((f.w + padX * 2) / 100, (f.h + padY * 2) / 100);
            const hp = new Path2D(hullPath);
            const grad = ctx.createLinearGradient(50, 0, 50, 100);
            grad.addColorStop(0, 'rgba(30,58,95,0.40)');
            grad.addColorStop(0.55, 'rgba(15,28,51,0.50)');
            grad.addColorStop(1, 'rgba(22,42,74,0.38)');
            ctx.fillStyle = grad;
            ctx.fill(hp);
            ctx.strokeStyle = 'rgba(91,143,191,0.95)';
            ctx.lineWidth = 1.6;
            ctx.lineJoin = 'round';
            ctx.stroke(hp);
            ctx.strokeStyle = 'rgba(56,189,248,0.45)';
            ctx.lineWidth = 0.45;
            ctx.stroke(hp);
            ctx.restore();
        }

        (mapData.corridors || []).forEach(c => {
            ctx.save();
            if (c.isSpur) {
                ctx.globalAlpha = 0.5;
                ctx.fillStyle = 'rgba(30, 64, 120, 0.45)';
                ctx.fillRect(c.x, c.y, c.w, c.h);
                ctx.strokeStyle = 'rgba(96, 165, 250, 0.65)';
                ctx.lineWidth = 1;
                ctx.setLineDash([5, 4]);
                ctx.strokeRect(c.x + 0.5, c.y + 0.5, Math.max(0, c.w - 1), Math.max(0, c.h - 1));
            } else {
                ctx.fillStyle = 'rgba(30, 64, 120, 0.55)';
                ctx.fillRect(c.x, c.y, c.w, c.h);
                ctx.fillStyle = 'rgba(59, 130, 246, 0.12)';
                ctx.fillRect(c.x + 4, c.y, c.w - 8, c.h);
            }
            ctx.restore();
        });

        (mapData.airlockChambers || []).forEach(ch => {
            ctx.save();
            ctx.fillStyle = 'rgba(71, 85, 105, 0.42)';
            ctx.fillRect(ch.x, ch.y, ch.w, ch.h);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)';
            ctx.lineWidth = 1.2;
            ctx.setLineDash([3, 2]);
            ctx.strokeRect(ch.x + 0.5, ch.y + 0.5, Math.max(0, ch.w - 1), Math.max(0, ch.h - 1));
            ctx.setLineDash([]);
            if (ch.innerHatch) {
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(ch.innerHatch.x, ch.innerHatch.y, ch.innerHatch.w, ch.innerHatch.h);
            }
            ctx.restore();
        });

        (mapData.storageClosets || []).forEach(sc => {
            ctx.save();
            ctx.fillStyle = 'rgba(148, 163, 184, 0.20)';
            ctx.fillRect(sc.x, sc.y, sc.w, sc.h);
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(sc.x, sc.y, sc.w, sc.h);
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(sc.x + sc.w * 0.5, sc.y + 2);
            ctx.lineTo(sc.x + sc.w * 0.5, sc.y + sc.h - 2);
            ctx.stroke();
            if (sc.door) {
                ctx.fillStyle = '#cbd5e1';
                ctx.fillRect(sc.door.x, sc.door.y, sc.door.w, sc.door.h);
            }
            ctx.restore();
        });

        (mapData.rooms || []).forEach(room => {
            const colors = this.getRoomColor(room.key);
            ctx.fillStyle = colors.floor || '#0c4a6e';
            ctx.globalAlpha = 0.55;
            ctx.fillRect(room.x, room.y, room.w, room.h);
            ctx.globalAlpha = 1;
            ctx.fillStyle = colors.fill;
            ctx.fillRect(room.x, room.y, room.w, room.h);

            if (showLabels && room.label) {
                const label = String(room.label).replace(/_/g, ' ').trim();
                const maxWidth = Math.max(0, room.w - 12);
                const fontSize = Math.max(8, Math.min(13, Math.floor(room.h / 4), Math.floor(maxWidth / Math.max(label.length * 0.62, 1))));
                if (maxWidth >= 24 && room.h >= 18 && fontSize >= 8) {
                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(room.x + 3, room.y + 3, Math.max(0, room.w - 6), Math.max(0, room.h - 6));
                    ctx.clip();
                    ctx.font = '600 ' + fontSize + 'px Arial, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillStyle = 'rgba(255,255,255,0.94)';
                    ctx.shadowColor = 'rgba(0,0,0,0.9)';
                    ctx.shadowBlur = 3;
                    ctx.fillText(label, room.x + room.w / 2, room.y + room.h / 2, maxWidth);
                    ctx.restore();
                }
            }

            this.drawFurniture(ctx, room, mapData.crewQuartersTier);
        });

        ctx.strokeStyle = '#1e293b';
        ctx.lineCap = 'square';
        (mapData.walls || []).forEach(wall => {
            ctx.lineWidth = wall.thickness || mapData.wallT || 6;
            ctx.beginPath();
            ctx.moveTo(wall.x1, wall.y1);
            ctx.lineTo(wall.x2, wall.y2);
            ctx.stroke();
        });
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.5)';
        (mapData.walls || []).forEach(wall => {
            ctx.lineWidth = Math.max(1, (wall.thickness || 6) - 3);
            ctx.beginPath();
            ctx.moveTo(wall.x1, wall.y1);
            ctx.lineTo(wall.x2, wall.y2);
            ctx.stroke();
        });

        (mapData.rooms || []).forEach(room => {
            const doors = Array.isArray(room.doors) ? room.doors : (room.door ? [room.door] : []);
            doors.forEach(d => {
                ctx.fillStyle = '#f59e0b';
                ctx.shadowColor = 'rgba(251,191,36,0.6)';
                ctx.shadowBlur = 4;
                ctx.fillRect(d.x, d.y, d.w, d.h);
                ctx.shadowBlur = 0;
                ctx.strokeStyle = '#b45309';
                ctx.lineWidth = 1;
                ctx.strokeRect(d.x, d.y, d.w, d.h);
            });
        });

        (mapData.airlocks || []).forEach(a => {
            ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 1.5;
            ctx.fillRect(a.x, a.y, a.w, a.h);
            ctx.strokeRect(a.x, a.y, a.w, a.h);
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
            ctx.lineWidth = 1;
            if (a.w > a.h) {
                ctx.beginPath();
                ctx.moveTo(a.x + a.w / 2, a.y);
                ctx.lineTo(a.x + a.w / 2, a.y + a.h);
                ctx.stroke();
            } else {
                ctx.beginPath();
                ctx.moveTo(a.x, a.y + a.h / 2);
                ctx.lineTo(a.x + a.w, a.y + a.h / 2);
                ctx.stroke();
            }
        });

        (mapData.weaponMounts || []).forEach(m => {
            ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
            ctx.strokeStyle = '#f87171';
            ctx.lineWidth = 1.5;
            if (m.arc === 'turret') {
                ctx.beginPath();
                ctx.arc(m.cx ?? (m.x + m.w / 2), m.cy ?? (m.y + m.h / 2), Math.min(m.w, m.h) / 2, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            } else {
                ctx.save();
                ctx.translate(m.cx ?? (m.x + m.w / 2), m.cy ?? (m.y + m.h / 2));
                ctx.rotate(m.angle || 0);
                ctx.fillRect(-m.w / 2, -m.h / 2, m.w, m.h);
                ctx.strokeRect(-m.w / 2, -m.h / 2, m.w, m.h);
                ctx.restore();
            }
        });

        return canvas;
    }
};