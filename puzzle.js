/* BLOOM — WORLD ATLAS
   Independent Puzzle Engine v2.0
*/

(() => {
  'use strict';

  let session = null;
  let generation = 0;

  function destroy() {
    generation++;

    if (session) {
      session.cleanup();
      session = null;
    }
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
        order.every((id, i) => id === i)
      );
    }

    let drag = null;
    let finished = false;
    let completionTimer = null;

    const tiles = new Map();
    const board = document.createElement('div');

    const row = p => Math.floor(p / n);
    const col = p => p % n;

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
          border: 'none',
          boxShadow:
            'inset 0 0 0 0.7px rgba(8,13,19,.75)',
          transition: 'none'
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
        tile.style.transition = 'none';

        tile.style.cursor =
          finished ? 'default' : 'grab';

        tile.style.boxShadow = finished
          ? 'none'
          : 'inset 0 0 0 0.7px rgba(8,13,19,.75)';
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

      render();

      Object.assign(board.style, {
        backgroundImage:
          `url(${JSON.stringify(photo.src)})`,
        backgroundSize: '100% 100%',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat'
      });

      tiles.forEach(tile => {
        tile.style.visibility = 'hidden';
      });

      board.animate?.(
        [
          {
            opacity: 0.85,
            filter: 'brightness(1.1)'
          },
          {
            opacity: 1,
            filter: 'brightness(1)'
          }
        ],
        {
          duration: 550,
          easing: 'ease-out'
        }
      );

      onMerge?.();

      completionTimer = setTimeout(() => {
        if (token === generation) {
          onComplete?.();
        }
      }, 700);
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

      drag = {
        pointerId: event.pointerId,
        id,
        position,
        startX: event.clientX,
        startY: event.clientY
      };

      board.setPointerCapture(event.pointerId);

      tile.style.zIndex = '20';
      tile.style.cursor = 'grabbing';
      tile.style.transition = 'none';
      tile.style.filter = 'brightness(1.08)';
    }

    function pointerMove(event) {
      if (
        !drag ||
        event.pointerId !== drag.pointerId
      ) return;

      event.preventDefault();

      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;

      const tile = tiles.get(drag.id);

      tile.style.transform =
        `translate3d(${dx}px,${dy}px,0)`;
    }

    function pointerUp(event) {
      if (
        !drag ||
        event.pointerId !== drag.pointerId
      ) return;

      const previous = drag;
      drag = null;

      const rect = board.getBoundingClientRect();

      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      if (
        x >= 0 &&
        y >= 0 &&
        x < rect.width &&
        y < rect.height
      ) {
        const targetCol = Math.floor(
          x / (rect.width / n)
        );

        const targetRow = Math.floor(
          y / (rect.height / n)
        );

        const target = targetRow * n + targetCol;
        const source = previous.position;

        if (source !== target) {
          [order[source], order[target]] =
            [order[target], order[source]];

          render();
          saveProgress();
          checkComplete();
        } else {
          render();
        }
      } else {
        render();
      }

      if (
        board.hasPointerCapture(event.pointerId)
      ) {
        board.releasePointerCapture(
          event.pointerId
        );
      }
    }

    function pointerCancel(event) {
      if (
        !drag ||
        event.pointerId !== drag.pointerId
      ) return;

      drag = null;
      render();

      if (
        board.hasPointerCapture(event.pointerId)
      ) {
        board.releasePointerCapture(
          event.pointerId
        );
      }
    }

    function cleanup() {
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

      drag = null;
      tiles.clear();
      board.remove();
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

    session = { cleanup };

    saveProgress();
    checkComplete();
  }

  window.BloomPuzzle = {
    start,
    destroy
  };

})();
