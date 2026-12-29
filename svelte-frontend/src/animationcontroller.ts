import type { SpriteFrameData } from "./spriteframedata";
import { makeImage } from "./utils";

export class AnimationController {
    context: CanvasRenderingContext2D;
    curFrames: SpriteFrameData[];
    curImgs: HTMLImageElement[];
    curFrameIndex: number;
    prev: number;
    ticks: number;
    animId: number;
    fps: number;
    animationScale: number;
    isPlaying: boolean;

    constructor(ctx2d: CanvasRenderingContext2D)
    {
        this.context = ctx2d;
        this.curFrames = [];
        this.curImgs = [];
        this.curFrameIndex = 0;
        this.prev = null;
        this.ticks = 0;
        this.animId = null;
        this.fps = 24;
        this.animationScale = 1;
        this.isPlaying = false;
    }

    resetAnimation()
    {
        this.curFrames = [];
        this.curImgs = [];
        this.curFrameIndex = 0;
        this.prev = null;
        this.ticks = 0;
    }

    tick(timestamp: number)
    {
        if(!this.isPlaying || this.curFrames.length === 0 || this.curImgs.length === 0)
        {
            this.stopAnimation();
            return;
        }

        if(this.prev === null)
        {
            this.prev = timestamp;
        }
        else
        {
            // Keep elapsed time instead of dropping the remainder on every frame.
            this.ticks += Math.min(timestamp - this.prev, 250);
            this.prev = timestamp;

            const safeFps = Math.min(120, Math.max(1, Number(this.fps) || 24));
            const frameDuration = 1000 / safeFps;
            let advanced = false;

            while(this.ticks >= frameDuration)
            {
                this.ticks -= frameDuration;
                this.curFrameIndex = (this.curFrameIndex + 1) % this.curFrames.length;
                advanced = true;
            }

            if(advanced)
            {
                this.clearCanvas();
                this.drawImage(this.curImgs[this.curFrameIndex], this.curFrames[this.curFrameIndex]);
            }
        }

        this.animId = requestAnimationFrame((ts)=>{ this.tick(ts); });
    }

    drawImage(frameImg: HTMLImageElement, rectInfo: SpriteFrameData, withBoundingBox = false, withClipping = false)
    {
        if(!this.context || !frameImg || !rectInfo) return;

        const r = rectInfo.rect;
        const frame = rectInfo.frameRect;
        const transform = rectInfo.transform;
        const flipFactorX = transform.flipX ? -1 : 1;
        const flipFactorY = transform.flipY ? -1 : 1;
        const totalScaleToDrawX = flipFactorX * this.animationScale;
        const totalScaleToDrawY = flipFactorY * this.animationScale;

        this.context.save();
        this.context.scale(totalScaleToDrawX, totalScaleToDrawY);
        if(transform.flipX) this.context.translate(-transform.newWidth, 0);
        if(transform.flipY) this.context.translate(0, -transform.newHeight);

        this.context.drawImage(
            frameImg,
            r.x, r.y, r.width, r.height,
            -frame.frameX * flipFactorX,
            -frame.frameY * flipFactorY,
            transform.newWidth,
            transform.newHeight
        );
        this.context.restore();

        if(withClipping)
        {
            this.context.clearRect(frame.frameWidth * this.animationScale, 0, this.context.canvas.width, this.context.canvas.height);
            this.context.clearRect(0, frame.frameHeight * this.animationScale, this.context.canvas.width, this.context.canvas.height);
        }

        if(withBoundingBox)
        {
            this.context.beginPath();
            this.context.rect(0, 0, frame.frameWidth * this.animationScale, frame.frameHeight * this.animationScale);
            this.context.stroke();
        }
    }

    async _prepFrameImages()
    {
        const imgCache: Map<string, HTMLImageElement> = new Map();
        for(const frame of this.curFrames)
        {
            let curimg: HTMLImageElement;
            if(frame.type === 'spritesheet_frame')
            {
                if(!imgCache.has(frame.spritesheetId))
                {
                    const image = await makeImage(frame);
                    imgCache.set(frame.spritesheetId, image);
                }
                curimg = imgCache.get(frame.spritesheetId);
            }
            else
            {
                curimg = await makeImage(frame);
            }
            this.curImgs.push(curimg);
        }
    }

    async initFrames(frames: SpriteFrameData[])
    {
        this.stopAnimation();
        this.curFrames = [...(frames || [])];
        this.curFrameIndex = 0;
        this.curImgs = [];
        if(this.curFrames.length === 0) return;
        await this._prepFrameImages();
    }

    play()
    {
        if(!this.context || this.curFrames.length === 0 || this.curImgs.length !== this.curFrames.length) return;
        if(this.isPlaying) return;

        this.curFrameIndex = 0;
        this.prev = null;
        this.ticks = 0;
        this.isPlaying = true;
        this.clearCanvas();
        this.drawImage(this.curImgs[0], this.curFrames[0]);
        this.animId = requestAnimationFrame((ts)=>{ this.tick(ts); });
    }

    stopAnimation()
    {
        if(this.animId !== null)
        {
            cancelAnimationFrame(this.animId);
        }
        this.resetAnimation();
        this.animId = null;
        this.isPlaying = false;
    }

    clearCanvas()
    {
        if(!this.context) return;
        this.context.clearRect(0, 0, this.context.canvas.width, this.context.canvas.height);
    }
}
