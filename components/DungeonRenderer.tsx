import React, { useRef, useEffect, useMemo, useState } from 'react';
import { Position, Direction } from '../types';

interface DungeonRendererProps {
  pos: Position;
  dir: Direction;
  floor: number;
  merchantSprite: string | null;
  mapData: number[][];
}

const DungeonRenderer: React.FC<DungeonRendererProps> = ({ pos, dir, floor, merchantSprite, mapData }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [merchImg, setMerchImg] = useState<HTMLImageElement | null>(null);

  // Load merchant image object when the sprite changes
  useEffect(() => {
    if (merchantSprite) {
      const img = new Image();
      img.src = merchantSprite;
      img.onload = () => setMerchImg(img);
    }
  }, [merchantSprite]);

  // Grid vectors for N, E, S, W
  const moveVecs = [
    { x: 0, y: -1 }, // N
    { x: 1, y: 0 },  // E
    { x: 0, y: 1 },  // S
    { x: -1, y: 0 }  // W
  ];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    
    // Use the passed mapData instead of global constant
    const currentMap = mapData || []; 

    // Clear background
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);

    if (!currentMap.length) return;

    const getTile = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= currentMap[0].length || y >= currentMap.length) return 1;
      return currentMap[y][x];
    };

    const getProjection = (dist: number) => {
      const scale = 1 / (dist + 1);
      const centerX = w / 2;
      const centerY = h / 2;
      const sizeX = w * scale;
      const sizeY = h * scale;
      return {
        x0: centerX - sizeX / 2,
        x1: centerX + sizeX / 2,
        y0: centerY - sizeY / 2,
        y1: centerY + sizeY / 2
      };
    };

    const drawPolygon = (points: {x: number, y: number}[], color: string, strokeColor: string) => {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };

    const maxDepth = 4;
    const forward = moveVecs[dir];
    const left = moveVecs[(dir + 3) % 4];
    const right = moveVecs[(dir + 1) % 4];

    // Painter's algorithm: draw from back to front
    for (let d = maxDepth; d >= 0; d--) {
      const near = getProjection(d);
      const far = getProjection(d + 1);
      const opacity = Math.max(0, 1 - d / (maxDepth + 1));
      
      const targetX = pos.x + forward.x * (d + 1);
      const targetY = pos.y + forward.y * (d + 1);
      const currentX = pos.x + forward.x * d;
      const currentY = pos.y + forward.y * d;

      const frontCell = getTile(targetX, targetY);
      const leftCell = getTile(currentX + left.x, currentY + left.y);
      const rightCell = getTile(currentX + right.x, currentY + right.y);

      // Floor & Ceiling
      const floorPoints = [
        {x: near.x0, y: near.y1}, {x: near.x1, y: near.y1},
        {x: far.x1, y: far.y1}, {x: far.x0, y: far.y1}
      ];
      drawPolygon(floorPoints, `rgba(0, ${15 * opacity}, 0, 1)`, `rgba(51, 255, 51, ${0.1 * opacity})`);

      const ceilPoints = [
        {x: near.x0, y: near.y0}, {x: near.x1, y: near.y0},
        {x: far.x1, y: far.y0}, {x: far.x0, y: far.y0}
      ];
      drawPolygon(ceilPoints, `rgba(0, ${10 * opacity}, 0, 1)`, `rgba(51, 255, 51, ${0.05 * opacity})`);

      // Side Walls
      if (leftCell === 1) {
        const leftPoints = [
          {x: near.x0, y: near.y0}, {x: far.x0, y: far.y0},
          {x: far.x0, y: far.y1}, {x: near.x0, y: near.y1}
        ];
        drawPolygon(leftPoints, `rgba(0, ${40 * opacity}, 0, 1)`, `rgba(51, 255, 51, ${opacity})`);
      }
      if (rightCell === 1) {
        const rightPoints = [
          {x: near.x1, y: near.y0}, {x: far.x1, y: far.y0},
          {x: far.x1, y: far.y1}, {x: near.x1, y: near.y1}
        ];
        drawPolygon(rightPoints, `rgba(0, ${40 * opacity}, 0, 1)`, `rgba(51, 255, 51, ${opacity})`);
      }

      // Front Interactables
      if (frontCell === 1) {
        const frontPoints = [
          {x: far.x0, y: far.y0}, {x: far.x1, y: far.y0},
          {x: far.x1, y: far.y1}, {x: far.x0, y: far.y1}
        ];
        drawPolygon(frontPoints, `rgba(0, ${30 * opacity}, 0, 1)`, `rgba(51, 255, 51, ${opacity})`);
      } else if (frontCell > 1) {
        ctx.save();
        const centerX = w / 2;
        const centerY = h / 2 + (h * 0.08 / (d + 1));
        const objSize = 25 / (d + 1.5);
        let objColor = '#fff';
        
        if (frontCell === 4) objColor = '#ffd700'; // Treasure
        else if (frontCell === 3) objColor = '#00ffff'; // Stairs
        else if (frontCell === 5) objColor = '#00ff00'; // Merchant
        else if (frontCell === 2) objColor = '#ff00ff'; // NPC
        
        ctx.shadowBlur = 10;
        ctx.shadowColor = objColor;
        ctx.fillStyle = objColor;
        
        if (frontCell === 4) {
          ctx.fillRect(centerX - objSize, centerY, objSize * 2, objSize);
        } else if (frontCell === 3) {
          ctx.beginPath();
          ctx.moveTo(centerX - objSize, centerY + objSize);
          ctx.lineTo(centerX + objSize, centerY + objSize);
          ctx.lineTo(centerX, centerY - objSize);
          ctx.fill();
        } else if (frontCell === 5) {
          if (merchImg) {
            const aspect = merchImg.width / merchImg.height;
            const drawW = objSize * 4;
            const drawH = drawW / aspect;
            ctx.shadowBlur = 15;
            ctx.shadowColor = "#00ff00";
            ctx.drawImage(merchImg, centerX - drawW/2, centerY - drawH/2, drawW, drawH);
          } else {
            // Fallback Merchant: Hooded figure
            ctx.beginPath();
            ctx.arc(centerX, centerY - objSize * 0.5, objSize * 0.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(centerX - objSize, centerY + objSize);
            ctx.lineTo(centerX + objSize, centerY + objSize);
            ctx.lineTo(centerX, centerY - objSize);
            ctx.fill();
          }
        } else {
          ctx.beginPath();
          ctx.arc(centerX, centerY, objSize, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.fillStyle = `rgba(0, 0, 0, ${1 - opacity})`;
      ctx.fillRect(0, 0, w, h);
    }
  }, [pos, dir, floor, moveVecs, merchImg, mapData]);

  return (
    <div className="relative bg-black overflow-hidden">
      <canvas 
        ref={canvasRef} 
        width={400} 
        height={300} 
        className="w-full aspect-[4/3] image-rendering-pixelated border-4 border-emerald-950"
      />
      <div className="absolute top-0 left-0 w-full p-4 flex justify-between items-start pointer-events-none font-mono">
        <div className="bg-black/60 border border-emerald-900 px-3 py-1 backdrop-blur-sm text-[10px] text-emerald-400 font-bold">
          FLOOR B{floor + 1}
        </div>
        <div className="bg-black/60 border border-emerald-900 px-3 py-1 backdrop-blur-sm text-[10px] text-emerald-400 font-bold">
          {Direction[dir]}
        </div>
      </div>
    </div>
  );
};

export default DungeonRenderer;