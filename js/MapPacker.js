const MapPacker = {
    createSpatialIndex: function(cellSize = 128) {
        const size = Math.max(16, Number(cellSize) || 128);
        const buckets = new Map();
        const keysFor = rect => {
            const minX = Math.floor(rect.x / size);
            const maxX = Math.floor((rect.x + rect.w) / size);
            const minY = Math.floor(rect.y / size);
            const maxY = Math.floor((rect.y + rect.h) / size);
            const keys = [];
            for (let x = minX; x <= maxX; x++) {
                for (let y = minY; y <= maxY; y++) keys.push(x + ':' + y);
            }
            return keys;
        };
        return {
            insert(rect) {
                for (const key of keysFor(rect)) {
                    if (!buckets.has(key)) buckets.set(key, []);
                    buckets.get(key).push(rect);
                }
            },
            query(rect, padding = 0) {
                const expanded = {
                    x: rect.x - padding, y: rect.y - padding,
                    w: rect.w + padding * 2, h: rect.h + padding * 2
                };
                const found = new Set();
                for (const key of keysFor(expanded)) {
                    for (const item of buckets.get(key) || []) found.add(item);
                }
                return [...found];
            }
        };
    },

    normalizeCorridors: function(corridors) {
        const epsilon = 0.01;
        const valid = (corridor) => corridor &&
            [corridor.x, corridor.y, corridor.w, corridor.h].every(Number.isFinite) &&
            corridor.w > 0 && corridor.h > 0;
        const result = (corridors || []).filter(valid).map(c => ({
            ...c,
            x: Number(c.x), y: Number(c.y), w: Number(c.w), h: Number(c.h)
        }));

        // Merge only collinear segments that share the same corridor width or
        // height. Perpendicular crossings remain intact as intentional junctions.
        let changed = true;
        while (changed) {
            changed = false;
            outer: for (let i = 0; i < result.length; i++) {
                for (let j = i + 1; j < result.length; j++) {
                    const a = result[i];
                    const b = result[j];
                    const sameVerticalAxis = Math.abs(a.x - b.x) <= epsilon &&
                        Math.abs(a.w - b.w) <= epsilon &&
                        b.y <= a.y + a.h + epsilon && a.y <= b.y + b.h + epsilon;
                    const sameHorizontalAxis = Math.abs(a.y - b.y) <= epsilon &&
                        Math.abs(a.h - b.h) <= epsilon &&
                        b.x <= a.x + a.w + epsilon && a.x <= b.x + b.w + epsilon;

                    if (sameVerticalAxis) {
                        const top = Math.min(a.y, b.y);
                        const bottom = Math.max(a.y + a.h, b.y + b.h);
                        a.y = top;
                        a.h = bottom - top;
                    } else if (sameHorizontalAxis) {
                        const left = Math.min(a.x, b.x);
                        const right = Math.max(a.x + a.w, b.x + b.w);
                        a.x = left;
                        a.w = right - left;
                    } else {
                        continue;
                    }

                    result.splice(j, 1);
                    changed = true;
                    break outer;
                }
            }
        }
        return result;
    },

    rectsOverlap: function(a, b, gap) {
        const g = gap || 0;
        return !(a.x + a.w + g <= b.x || b.x + b.w + g <= a.x || a.y + a.h + g <= b.y || b.y + b.h + g <= a.y);
    },

    packRooms: function(rooms, corridor, bounds, gap, seed, revision) {
        let randomState = ((seed >>> 0) ^ Math.imul(revision || 0, 0x9E3779B1)) || 1;
        const random = () => {
            randomState = (randomState + 0x6D2B79F5) >>> 0;
            let t = randomState;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };

        const placed = [];
        const occupied = this.createSpatialIndex(128);
        const g = Math.max(gap || 8, 6);

        const isCrewQuarters = r => (r.key || '').toLowerCase() === 'crew_quarters';
        const isNearBridge = (cand, bridge) => {
            if (!bridge) return false;
            const pad = 28;
            return !(
                cand.x + cand.w + pad <= bridge.x ||
                bridge.x + bridge.w + pad <= cand.x ||
                cand.y + cand.h + pad <= bridge.y ||
                bridge.y + bridge.h + pad <= cand.y
            );
        };

        const bridgeRoom = (rooms || []).find(r => (r.key || '').toLowerCase() === 'bridge') || null;
        const packableRooms = (rooms || []).filter(r => (r.key || '').toLowerCase() !== 'bridge');

        // Prevent pathological configurations (notably unlimited-bay frames) from
        // creating thousands of rooms and monopolizing the browser's main thread.
        const MAX_PACKABLE_ROOMS = 60;
        if (packableRooms.length > MAX_PACKABLE_ROOMS) {
            throw new Error(`This layout contains ${packableRooms.length} rooms to place. The generator limit is ${MAX_PACKABLE_ROOMS}; reduce the expansion bay quantities.`);
        }

        const sorted = packableRooms.slice().sort((a, b) => {
            const am = a.mandatory ? 0 : 1;
            const bm = b.mandatory ? 0 : 1;
            if (am !== bm) return am - bm;
            return (b.w * b.h) - (a.w * a.h);
        });

        const rev = revision || 0;
        if (rev > 0) {
            for (let start = 0; start < sorted.length;) {
                let end = start + 1;
                while (end < sorted.length
                    && sorted[end].mandatory === sorted[start].mandatory
                    && Math.abs((sorted[end].w * sorted[end].h) - (sorted[start].w * sorted[start].h)) < 0.01) {
                    end++;
                }
                const groupLength = end - start;
                if (groupLength > 1) {
                    const offset = rev % groupLength;
                    const group = sorted.splice(start, groupLength);
                    sorted.splice(start, groupLength, ...group.slice(offset), ...group.slice(0, offset));
                }
                start = end;
            }
        }

        const usableH = Math.max(bounds.h - 4, 1);
        const n = Math.max(sorted.length, 1);
        const slotStep = usableH / n;
        const placedIndices = new Set();

        const tryPlaceAt = (room, side, y, useGap, allowBridgeAdjacency = false) => {
            const x = side === 'left' ? corridor.x - room.w : corridor.x + corridor.w;
            const clampedY = Math.max(bounds.y, Math.min(y, bounds.y + bounds.h - room.h));
            const candidate = { x, y: clampedY, w: room.w, h: room.h };
            if (candidate.x < bounds.x || candidate.x + candidate.w > bounds.x + bounds.w) return false;
            if (candidate.y < bounds.y || candidate.y + candidate.h > bounds.y + bounds.h) return false;
            if (isCrewQuarters(room) && !allowBridgeAdjacency && isNearBridge(candidate, bridgeRoom)) return false;
            if (occupied.query(candidate, useGap).some(o => this.rectsOverlap(candidate, o, useGap))) return false;

            placed.push({
                ...room,
                x: candidate.x,
                y: candidate.y,
                door: {
                    x: side === 'left' ? corridor.x - 3 : corridor.x + corridor.w - 3,
                    y: candidate.y + room.h / 2 - 10,
                    w: 6,
                    h: 20,
                    orientation: 'vertical'
                }
            });
            occupied.insert(candidate);
            return true;
        };

        sorted.forEach((room, idx) => {
            const preferredLeft = room.preferSide === 'left'
                ? true
                : room.preferSide === 'right'
                    ? false
                    : ((idx + rev) % 2 === 0);
            const trySides = preferredLeft ? ['left', 'right'] : ['right', 'left'];

            const preferredYs = [];
            const phase = rev ? (rev % Math.max(n, 1)) : 0;
            const startRatio = isCrewQuarters(room) ? 0.35 : 0;
            const baseY = bounds.y + (((idx + phase) % n) + 0.5) * slotStep - room.h / 2;
            preferredYs.push(baseY);
            for (let k = 1; k <= n; k++) {
                preferredYs.push(bounds.y + ((idx + k) % n + 0.5) * slotStep - room.h / 2);
                preferredYs.push(bounds.y + ((idx - k + n * 10) % n + 0.5) * slotStep - room.h / 2);
            }
            for (let y = bounds.y + bounds.h * startRatio; y + room.h <= bounds.y + bounds.h + 4; y += g) {
                preferredYs.push(y);
            }

            // Prefer positions near the room's assigned vertical band instead of
            // shuffling candidates. This keeps layouts visually balanced while the
            // seeded phase still provides repeatable variation between revisions.
            const targetY = isCrewQuarters(room)
                ? bounds.y + bounds.h - room.h - Math.min(bounds.h * 0.08, room.h * 0.15)
                : baseY;
            const candidateRank = new Map();
            preferredYs.forEach((y, order) => {
                const key = Math.round(y * 100) / 100;
                const prior = candidateRank.get(key);
                if (prior === undefined || order < prior) candidateRank.set(key, order);
            });
            preferredYs.length = 0;
            candidateRank.forEach((order, y) => preferredYs.push(y));
            preferredYs.sort((a, b) => {
                const scoreA = Math.abs(a - targetY);
                const scoreB = Math.abs(b - targetY);
                if (Math.abs(scoreA - scoreB) > 0.01) return scoreA - scoreB;
                return candidateRank.get(a) - candidateRank.get(b);
            });

            for (const side of trySides) {
                let placedRoom = false;
                for (let yi = 0; yi < preferredYs.length; yi++) {
                    if (tryPlaceAt(room, side, preferredYs[yi], g, false)) {
                        placedIndices.add(idx);
                        placedRoom = true;
                        break;
                    }
                }
                if (placedRoom) break;
            }
        });

        const scanStep = Math.max(4, Math.floor(g * 0.5));
        const fallbackGaps = [g, 4, 2, 0];
        fallbackGaps.forEach(useGap => {
            sorted.forEach((room, idx) => {
                if (placedIndices.has(idx)) return;
                if (room.w > bounds.w || room.h > bounds.h) return;

                const preferredLeft = room.preferSide === 'left'
                    ? true
                    : room.preferSide === 'right'
                        ? false
                        : ((idx + rev) % 2 === 0);
                const sides = preferredLeft ? ['left', 'right'] : ['right', 'left'];

                for (const side of sides) {
                    let placedRoom = false;
                    const yStart = isCrewQuarters(room) ? bounds.y + room.h : bounds.y;
                    for (let y = yStart; y + room.h <= bounds.y + bounds.h; y += scanStep) {
                        if (tryPlaceAt(room, side, y, useGap, false)) {
                            placedIndices.add(idx);
                            placedRoom = true;
                            break;
                        }
                    }
                    if (!placedRoom) {
                        for (let y = bounds.y; y + room.h <= bounds.y + bounds.h; y += scanStep) {
                            if (tryPlaceAt(room, side, y, useGap, false)) {
                                placedIndices.add(idx);
                                placedRoom = true;
                                break;
                            }
                        }
                    }
                    if (placedRoom) break;
                }
            });
        });

        fallbackGaps.forEach(useGap => {
            sorted.forEach((room, idx) => {
                if (placedIndices.has(idx)) return;
                if (room.w > bounds.w || room.h > bounds.h) return;
                const sides = ['left', 'right'];
                for (const side of sides) {
                    let placedRoom = false;
                    for (let y = bounds.y + bounds.h - room.h; y >= bounds.y; y -= scanStep) {
                        if (tryPlaceAt(room, side, y, useGap, true)) {
                            placedIndices.add(idx);
                            placedRoom = true;
                            break;
                        }
                    }
                    if (placedRoom) break;
                }
            });
        });

        // Preserve the array return contract while exposing rooms that could not be placed.
        placed.unplacedRooms = sorted
            .filter((room, index) => !placedIndices.has(index))
            .map(room => ({
                key: room.key || '',
                label: room.label || room.key || 'Unnamed room',
                width: room.w,
                height: room.h
            }));

        return placed;
    },

    repairLayout: function(mapData, buildWallsFn) {
        const report = { corrected: [], unfixable: [] };
        const frame = mapData?.frame;
        if (!frame || ![frame.x, frame.y, frame.w, frame.h].every(Number.isFinite) || frame.w <= 0 || frame.h <= 0) {
            report.unfixable.push('Invalid hull frame; room placement cannot be repaired.');
            return report;
        }

        const rooms = Array.isArray(mapData.rooms) ? mapData.rooms : [];
        const validRect = r => r && [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.w > 0 && r.h > 0;
        const intersects = (a, b, gap = 2) =>
            a.x < b.x + b.w + gap && a.x + a.w + gap > b.x &&
            a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
        const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
        const fixed = this.createSpatialIndex(128);
        const step = Math.max(8, Math.round((mapData.gridScale || 32) * 0.25));

        const bridgeRoom = rooms.find(r => (r.key || '').toLowerCase() === 'bridge') || null;
        const isCrewQuarters = r => (r.key || '').toLowerCase() === 'crew_quarters';
        const nearBridge = cand => {
            if (!bridgeRoom) return false;
            const pad = 28;
            return !(
                cand.x + cand.w + pad <= bridgeRoom.x ||
                bridgeRoom.x + bridgeRoom.w + pad <= cand.x ||
                cand.y + cand.h + pad <= bridgeRoom.y ||
                bridgeRoom.y + bridgeRoom.h + pad <= cand.y
            );
        };

        const ordered = rooms.slice().sort((a, b) => {
            const anchor = r => ['bridge', 'power_core'].includes(r.key) ? 0 : 1;
            return anchor(a) - anchor(b);
        });
        ordered.forEach((room, index) => {
            const label = room.label || room.key || `Room ${index + 1}`;
            if (!validRect(room)) {
                report.unfixable.push(`${label}: invalid dimensions cannot be repaired automatically.`);
                return;
            }
            const original = { x: room.x, y: room.y };
            room.w = Math.min(room.w, frame.w);
            room.h = Math.min(room.h, frame.h);
            room.x = clamp(room.x, frame.x, frame.x + frame.w - room.w);
            room.y = clamp(room.y, frame.y, frame.y + frame.h - room.h);

            const isAnchor = ['bridge', 'power_core'].includes(room.key);
            const collides = pos => {
                const candidate = { ...room, ...pos };
                if (isCrewQuarters(room) && nearBridge(candidate)) return true;
                return fixed.query(candidate, 2).some(other => intersects(candidate, other, 2));
            };
            if (collides({ x: room.x, y: room.y })) {
                let found = false;
                const maxX = Math.max(0, Math.floor((frame.w - room.w) / step));
                const maxY = Math.max(0, Math.floor((frame.h - room.h) / step));
                // Search outward from the original grid position and stop at the first
                // valid location. Never build, sort, or exhaustively score the whole grid.
                const originX = clamp(Math.round((original.x - frame.x) / step), 0, maxX);
                const originY = clamp(Math.round((original.y - frame.y) / step), 0, maxY);
                const testCandidate = (xi, yi) => {
                    const candidate = { x: frame.x + xi * step, y: frame.y + yi * step };
                    if (collides(candidate)) return false;
                    room.x = candidate.x;
                    room.y = candidate.y;
                    found = true;
                    return true;
                };

                if (isCrewQuarters(room)) {
                    // Crew quarters retain the intended aft/bottom-deck preference.
                    const xOrder = Array.from({ length: maxX + 1 }, (_, xi) => xi)
                        .sort((a, b) => Math.abs(a - originX) - Math.abs(b - originX));
                    for (let yi = maxY; yi >= 0 && !found; yi--) {
                        for (const xi of xOrder) {
                            if (testCandidate(xi, yi)) break;
                        }
                    }
                } else {
                    const maxRadius = maxX + maxY;
                    for (let radius = 0; radius <= maxRadius && !found; radius++) {
                        for (let dy = -radius; dy <= radius && !found; dy++) {
                            const dx = radius - Math.abs(dy);
                            const yi = originY + dy;
                            if (yi < 0 || yi > maxY) continue;
                            const leftX = originX - dx;
                            if (leftX >= 0 && leftX <= maxX && testCandidate(leftX, yi)) break;
                            if (dx > 0) {
                                const rightX = originX + dx;
                                if (rightX >= 0 && rightX <= maxX && testCandidate(rightX, yi)) break;
                            }
                        }
                    }
                }
                if (!found) {
                    if (isAnchor) report.unfixable.push(`${label}: overlaps another anchored room; automatic repair would break the bridge/core placement.`);
                    else report.unfixable.push(`${label}: no non-overlapping position fits inside the hull frame.`);
                }
            }

            if (room.door && [room.door.x, room.door.y, room.door.w, room.door.h].every(Number.isFinite)) {
                const d = room.door;
                const horizontal = d.orientation === 'horizontal' || (d.orientation !== 'vertical' && d.w >= d.h);
                if (horizontal) {
                    d.x = clamp(d.x, room.x, room.x + room.w - d.w);
                    const edgeY = Math.abs(d.y - room.y) <= Math.abs(d.y - (room.y + room.h)) ? room.y : room.y + room.h;
                    d.y = edgeY - d.h / 2;
                } else {
                    d.y = clamp(d.y, room.y, room.y + room.h - d.h);
                    const edgeX = Math.abs(d.x - room.x) <= Math.abs(d.x - (room.x + room.w)) ? room.x : room.x + room.w;
                    d.x = edgeX - d.w / 2;
                }
            }
            if (Math.abs(room.x - original.x) > 0.01 || Math.abs(room.y - original.y) > 0.01) report.corrected.push(`${label}: repositioned to fit without overlapping.`);
            fixed.insert(room);
        });

        if (typeof buildWallsFn === 'function') mapData.walls = buildWallsFn(rooms, mapData.corridors || [], mapData.wallT);
        return report;
    },

    validateLayout: function(mapData) {
        const errors = [];
        const warnings = [];
        const frame = mapData?.frame;
        const rooms = Array.isArray(mapData?.rooms) ? mapData.rooms : [];
        const corridors = Array.isArray(mapData?.corridors) ? mapData.corridors : [];
        const walls = Array.isArray(mapData?.walls) ? mapData.walls : [];
        const finiteRect = r => r && [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.w > 0 && r.h > 0;
        const overlaps = (a, b, tolerance = 1) =>
            a.x < b.x + b.w - tolerance && a.x + a.w > b.x + tolerance &&
            a.y < b.y + b.h - tolerance && a.y + a.h > b.y + tolerance;

        if (!finiteRect(frame)) {
            errors.push('The hull frame has invalid dimensions.');
            return { errors, warnings, total: 1 };
        }

        // Build the connected corridor component rooted at the primary corridor.
        // Touching or overlapping corridor rectangles form a continuous walkable network.
        const corridorTouches = (a, b) =>
            a.x <= b.x + b.w + 1 && a.x + a.w + 1 >= b.x &&
            a.y <= b.y + b.h + 1 && a.y + a.h + 1 >= b.y;
        const reachableCorridors = new Set();
        if (corridors.length && finiteRect(corridors[0])) {
            const queue = [0];
            reachableCorridors.add(0);
            while (queue.length) {
                const current = queue.shift();
                for (let i = 0; i < corridors.length; i++) {
                    if (reachableCorridors.has(i) || !finiteRect(corridors[i])) continue;
                    if (corridorTouches(corridors[current], corridors[i])) {
                        reachableCorridors.add(i);
                        queue.push(i);
                    }
                }
            }
        }
        corridors.forEach((corridor, i) => {
            if (finiteRect(corridor) && corridors.length && !reachableCorridors.has(i)) {
                warnings.push(`Corridor ${i + 1}: disconnected from the primary corridor network.`);
            }
        });

        rooms.forEach((room, i) => {
            const label = room.label || room.key || `Room ${i + 1}`;
            if (!finiteRect(room)) {
                errors.push(`${label}: invalid position or dimensions.`);
                return;
            }
            const eps = 1;
            if (room.x < frame.x - eps || room.y < frame.y - eps ||
                room.x + room.w > frame.x + frame.w + eps ||
                room.y + room.h > frame.y + frame.h + eps) {
                errors.push(`${label}: extends outside the rectangular hull frame.`);
            }
            if (room.door) {
                const d = room.door;
                if (![d.x, d.y, d.w, d.h].every(Number.isFinite) || d.w <= 0 || d.h <= 0) {
                    errors.push(`${label}: invalid door geometry.`);
                } else {
                    const doorTouchesRoom = d.x <= room.x + room.w + 2 && d.x + d.w >= room.x - 2 &&
                        d.y <= room.y + room.h + 2 && d.y + d.h >= room.y - 2;
                    if (!doorTouchesRoom) {
                        warnings.push(`${label}: door marker does not touch the room boundary.`);
                    } else {
                        const doorTouchesMainNetwork = [...reachableCorridors].some(index => {
                            const corridor = corridors[index];
                            return d.x < corridor.x + corridor.w && d.x + d.w > corridor.x &&
                                d.y < corridor.y + corridor.h && d.y + d.h > corridor.y;
                        });
                        if (!doorTouchesMainNetwork) {
                            warnings.push(`${label}: door does not connect to the primary corridor network.`);
                        }
                    }
                }
            }
        });

        for (let i = 0; i < rooms.length; i++) {
            if (!finiteRect(rooms[i])) continue;
            for (let j = i + 1; j < rooms.length; j++) {
                if (!finiteRect(rooms[j])) continue;
                if (overlaps(rooms[i], rooms[j], 2)) {
                    errors.push(`${rooms[i].label || rooms[i].key} overlaps ${rooms[j].label || rooms[j].key}.`);
                }
            }
        }

        corridors.forEach((corridor, i) => {
            if (!finiteRect(corridor)) {
                errors.push(`Corridor ${i + 1} has invalid dimensions.`);
            }
        });

        walls.forEach((wall, i) => {
            if (![wall.x1, wall.y1, wall.x2, wall.y2].every(Number.isFinite) ||
                (Math.abs(wall.x1 - wall.x2) < 0.01 && Math.abs(wall.y1 - wall.y2) < 0.01)) {
                warnings.push(`Wall segment ${i + 1} is invalid or has zero length.`);
            }
        });

        const auxiliaryRect = (rect, label) => {
            if (!finiteRect(rect)) {
                errors.push(`${label} has invalid position or dimensions.`);
                return false;
            }
            return true;
        };
        (mapData.airlocks || []).forEach((airlock, i) => {
            auxiliaryRect(airlock, `Airlock ${airlock.side || i + 1}`);
        });
        (mapData.airlockChambers || []).forEach((chamber, i) => {
            const label = `Airlock chamber ${chamber.side || i + 1}`;
            if (!auxiliaryRect(chamber, label)) return;
            if (chamber.innerHatch) {
                const hatch = chamber.innerHatch;
                if (![hatch.x, hatch.y, hatch.w, hatch.h].every(Number.isFinite) || hatch.w <= 0 || hatch.h <= 0) {
                    errors.push(`${label} has invalid inner hatch geometry.`);
                } else {
                    const touches = hatch.x <= chamber.x + chamber.w + 2 && hatch.x + hatch.w >= chamber.x - 2 &&
                        hatch.y <= chamber.y + chamber.h + 2 && hatch.y + hatch.h >= chamber.y - 2;
                    if (!touches) warnings.push(`${label} inner hatch does not touch the chamber boundary.`);
                }
            }
        });
        (mapData.storageClosets || []).forEach((closet, i) => {
            const label = `Storage closet ${i + 1}`;
            if (!auxiliaryRect(closet, label)) return;
            if (closet.door) {
                const door = closet.door;
                if (![door.x, door.y, door.w, door.h].every(Number.isFinite) || door.w <= 0 || door.h <= 0) {
                    errors.push(`${label} has invalid door geometry.`);
                } else {
                    const touches = door.x <= closet.x + closet.w + 2 && door.x + door.w >= closet.x - 2 &&
                        door.y <= closet.y + closet.h + 2 && door.y + door.h >= closet.y - 2;
                    if (!touches) warnings.push(`${label} door does not touch the closet boundary.`);
                }
            }
        });
        (mapData.weaponMounts || []).forEach((mount, i) => {
            const label = `Weapon mount ${mount.label || i + 1}`;
            if (!auxiliaryRect(mount, label)) return;
            if (!Number.isFinite(mount.cx) || !Number.isFinite(mount.cy) ||
                !Number.isFinite(mount.anchorX) || !Number.isFinite(mount.anchorY)) {
                warnings.push(`${label} has incomplete hull anchor coordinates.`);
            }
            if (!['forward', 'aft', 'port', 'starboard', 'turret'].includes(mount.arc)) {
                warnings.push(`${label} has an unknown firing arc.`);
            }
        });

        return { errors, warnings, total: errors.length + warnings.length };
    }
};