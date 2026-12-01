/* BLOOM — WORLD ATLAS
   Magnetic Puzzle Engine v1.0
*/

(() => {
  'use strict';

  let session = null;
  let generation = 0;

  function destroy() {
    generation++;

    if (!session) return;

    session.cleanup();
    session = null;
  }

  async function start(options) {
    destroy();

    const token = generation;

    const {
      container,
      image,
      size,
      savedState,
      onMove,
      onMerge,
      onComplete
    } = options;

    const n = Number(size);
    const total = n * n;

    if (![3, 4, 5, 6, 8, 10].includes(n)) {
      throw new Error('Invalid puzzle size');
    }

    if (!container || !image) {
      throw new Error('Missing puzzle data');
    }

    const photo = new Image();

    await new Promise((resolve, reject) => {
      photo.onload = resolve;
      photo.onerror = reject;
      photo.src = image;
    });

    if (token !== generation) return;

    let order = Array.from(
      { length: total },
      (_, i) => i
    );

    function validState(data) {
      return (
        Array.isArray(data?.order) &&
        data.order.length === total &&
        new Set(data.order).size === total &&
        data.order.every(
          x => Number.isInteger(x) &&
          x >= 0 && x < total
        )
      );
    }

    if (validState(savedState)) {
      order = [...savedState.order];
    } else {
      do {
        for (let i = total - 1; i > 0; i--) {
          const j = Math.floor(
            Math.random() * (i + 1)
          );

          [order[i], order[j]] =
            [order[j], order[i]];
        }
      } while (
        order.every((value, i) => value === i)
      );
    }

    let drag = null;
    let finished = false;
    let completionTimer = null;

    const tiles = new Map();

    const board = document.createElement('div');

    board.className = 'bloom-puzzle-engine';

    Object.assign(board.style, {
      position: 'relative',
      display: 'block',
      width: '100%',
      aspectRatio: String(
        photo.naturalWidth / photo.naturalHeight
      ),
      overflow: 'hidden',
      borderRadius: '12px',
      touchAction: 'none',
      userSelect: 'none',
      WebkitUserSelect: 'none',
      WebkitTouchCallout: 'none',
      background: '#080d13',
      isolation: 'isolate',
      boxShadow: '0 18px 60px rgba(0,0,0,.4)'
    });

    container.replaceChildren(board);

    const row = p => Math.floor(p / n);
    const col = p => p % n;

    function neighbors(p) {
      const result = [];

      if (col(p) > 0) result.push(p - 1);
      if (col(p) < n - 1) result.push(p + 1);
      if (row(p) > 0) result.push(p - n);
      if (row(p) < n - 1) result.push(p + n);

      return result;
    }

    function connected(a, b) {
      if (!neighbors(a).includes(b)) {
        return false;
      }

      const x = order[a];
      const y = order[b];

      return (
        row(y) - row(x) === row(b) - row(a) &&
        col(y) - col(x) === col(b) - col(a)
      );
    }

    function getGroup(position) {
      const group = new Set([position]);
      const queue = [position];

      while (queue.length) {
        const current = queue.shift();

        for (const next of neighbors(current)) {
          if (
            !group.has(next) &&
            connected(current, next)
          ) {
            group.add(next);
            queue.push(next);
          }
        }
      }

      return [...group];
    }

    function countConnections() {
      let count = 0;

      for (let i = 0; i < total; i++) {
        for (const j of neighbors(i)) {
          if (j > i && connected(i, j)) {
            count++;
          }
        }
      }

      return count;
    }

    function createTiles() {
      for (let id = 0; id < total; id++) {
        const tile = document.createElement('div');

        tile.className = 'bloom-puzzle-tile';
        tile.dataset.tile = String(id);

        Object.assign(tile.style, {
          position: 'absolute',
          width: `${100 / n}%`,
          height: `${100 / n}%`,
          boxSizing: 'border-box',
          backgroundImage:
            `url(${JSON.stringify(photo.src)})`,
          backgroundSize:
            `${n * 100}% ${n * 100}%`,
          backgroundPosition:
            `${col(id) * 100 / (n - 1)}% ` +
            `${row(id) * 100 / (n - 1)}%`,
          backgroundRepeat: 'no-repeat',
          touchAction: 'none',
          cursor: 'grab',
          transition:
            'left 160ms ease, top 160ms ease',
          borderStyle: 'solid',
          borderColor: 'rgba(8,13,19,.72)',
          borderWidth: '1px'
        });

        tiles.set(id, tile);
        board.append(tile);
      }
    }

    function render() {
      order.forEach((id, position) => {
        const tile = tiles.get(id);

        tile.style.left =
          `${col(position) * 100 / n}%`;

        tile.style.top =
          `${row(position) * 100 / n}%`;

        tile.style.transform = '';
        tile.style.zIndex = '1';
        tile.style.filter = '';
        tile.style.cursor = 'grab';

        tile.style.transition =
          'left 160ms ease, top 160ms ease';

        tile.style.borderTopWidth =
          row(position) > 0 &&
          connected(position, position - n)
            ? '0' : '1px';

        tile.style.borderBottomWidth =
          row(position) < n - 1 &&
          connected(position, position + n)
            ? '0' : '1px';

        tile.style.borderLeftWidth =
          col(position) > 0 &&
          connected(position, position - 1)
            ? '0' : '1px';

        tile.style.borderRightWidth =
          col(position) < n - 1 &&
          connected(position, position + 1)
            ? '0' : '1px';
      });
    }

    function saveProgress() {
      onMove?.({
        order: [...order],
        size: n
      });
    }

    function checkComplete() {
      if (finished) return;

      const solved = order.every(
        (id, position) => id === position
      );

      if (!solved) return;

      finished = true;

      tiles.forEach(tile => {
        tile.style.borderWidth = '0';
        tile.style.cursor = 'default';
      });

      board.animate?.([
        { opacity: .8 },
        { opacity: 1 }
      ], {
        duration: 450,
        easing: 'ease-out'
      });

      completionTimer = setTimeout(() => {
        if (token === generation) {
          onComplete?.();
        }
      }, 650);
    }

    function pointerDown(event) {
      if (finished || drag) return;
      if (event.button !== 0) return;

      const tile = event.target.closest(
        '[data-tile]'
      );

      if (!tile) return;

      const id = Number(tile.dataset.tile);
      const position = order.indexOf(id);

      if (position < 0) return;

      event.preventDefault();

      const group = getGroup(position);

      drag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        group,
        ids: group.map(p => order[p])
      };

      board.setPointerCapture(event.pointerId);

      drag.ids.forEach(pieceId => {
        const piece = tiles.get(pieceId);

        piece.style.zIndex = '20';
        piece.style.transition = 'none';
        piece.style.cursor = 'grabbing';
        piece.style.filter = 'brightness(1.07)';
      });
    }

    function pointerMove(event) {
      if (
        !drag ||
        event.pointerId !== drag.pointerId
      ) return;

      event.preventDefault();

      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;

      drag.ids.forEach(id => {
        tiles.get(id).style.transform =
          `translate3d(${dx}px,${dy}px,0)`;
      });
    }

    function moveGroup(group, dr, dc) {
      if (!dr && !dc) return false;

      const source = new Set(group);
      const targets = [];

      for (const p of group) {
        const r = row(p) + dr;
        const c = col(p) + dc;

        if (
          r < 0 || r >= n ||
          c < 0 || c >= n
        ) return false;

        targets.push(r * n + c);
      }

      const targetSet = new Set(targets);

      const incoming = targets.filter(
        p => !source.has(p)
      );

      const outgoing = group.filter(
        p => !targetSet.has(p)
      );

      /*
       * Preserve existing groups.
       * A move cannot tear apart another block.
       */

      const incomingSet = new Set(incoming);

      for (const p of incoming) {
        const otherGroup = getGroup(p);

        if (
          otherGroup.some(
            cell => !incomingSet.has(cell)
          )
        ) return false;
      }

      const next = [...order];

      group.forEach((p, i) => {
        next[targets[i]] = order[p];
      });

      /*
       * Move displaced pieces into the cells
       * vacated by the dragged group.
       */

      const delta = dr * n + dc;

      for (const p of incoming) {
        let destination = p - delta;

        while (targetSet.has(destination)) {
          destination -= delta;
        }

        if (!outgoing.includes(destination)) {
          return false;
        }

        next[destination] = order[p];
      }

      /*
       * Verify that displaced connected pieces
       * retain their relative positions.
       */

      const nextPositions = new Map(
        next.map((id, p) => [id, p])
      );

      for (const p of incoming) {
        for (const q of neighbors(p)) {
          if (!connected(p, q)) continue;

          const a = nextPositions.get(order[p]);
          const b = nextPositions.get(order[q]);

          if (
            row(b) - row(a) !== row(q) - row(p) ||
            col(b) - col(a) !== col(q) - col(p)
          ) return false;
        }
      }

      if (new Set(next).size !== total) {
        return false;
      }

      order = next;

      return true;
    }

    function releasePointer(event) {
      if (
        board.hasPointerCapture(event.pointerId)
      ) {
        board.releasePointerCapture(
          event.pointerId
        );
      }
    }

    function pointerUp(event) {
      if (
        !drag ||
        event.pointerId !== drag.pointerId
      ) return;

      const activeDrag = drag;
      drag = null;

      releasePointer(event);

      const rect = board.getBoundingClientRect();

      const dx = event.clientX -
        activeDrag.startX;

      const dy = event.clientY -
        activeDrag.startY;

      const dc = Math.round(
        dx / (rect.width / n)
      );

      const dr = Math.round(
        dy / (rect.height / n)
      );

      const before = countConnections();

      const moved = moveGroup(
        activeDrag.group,
        dr,
        dc
      );

      render();

      if (!moved) return;

      const after = countConnections();

      if (after > before) {
        onMerge?.();
      }

      saveProgress();
      checkComplete();
    }

    function pointerCancel(event) {
      if (
        !drag ||
        event.pointerId !== drag.pointerId
      ) return;

      drag = null;
      releasePointer(event);
      render();
    }

    function preventMenu(event) {
      event.preventDefault();
    }

    createTiles();
    render();

    board.addEventListener(
      'pointerdown', pointerDown
    );

    board.addEventListener(
      'pointermove', pointerMove
    );

    board.addEventListener(
      'pointerup', pointerUp
    );

    board.addEventListener(
      'pointercancel', pointerCancel
    );

    board.addEventListener(
      'lostpointercapture', pointerCancel
    );

    board.addEventListener(
      'contextmenu', preventMenu
    );

    session = {
      cleanup() {
        clearTimeout(completionTimer);

        board.removeEventListener(
          'pointerdown', pointerDown
        );

        board.removeEventListener(
          'pointermove', pointerMove
        );

        board.removeEventListener(
          'pointerup', pointerUp
        );

        board.removeEventListener(
          'pointercancel', pointerCancel
        );

        board.removeEventListener(
          'lostpointercapture', pointerCancel
        );

        board.removeEventListener(
          'contextmenu', preventMenu
        );

        board.remove();

        drag = null;
        tiles.clear();
      }
    };

    saveProgress();
    checkComplete();
  }

  window.BloomPuzzle = {
    start,
    destroy
  };

})();
