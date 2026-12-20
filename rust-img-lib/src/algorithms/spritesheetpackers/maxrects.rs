use crate::{algorithms::{FitRect, PackingRectangle}, utils::PackError};

#[derive(Clone, Copy, Debug)]
struct Rect {
    x: u32,
    y: u32,
    w: u32,
    h: u32,
}

impl Rect {
    fn right(self) -> u32 { self.x + self.w }
    fn bottom(self) -> u32 { self.y + self.h }
    fn contains(self, other: Rect) -> bool {
        other.x >= self.x && other.y >= self.y &&
            other.right() <= self.right() && other.bottom() <= self.bottom()
    }
    fn intersects(self, other: Rect) -> bool {
        self.x < other.right() && self.right() > other.x &&
            self.y < other.bottom() && self.bottom() > other.y
    }
}

fn split_free_rectangles(free: &mut Vec<Rect>, used: Rect) {
    let mut next = Vec::with_capacity(free.len() * 2);
    for area in free.drain(..) {
        if !area.intersects(used) {
            next.push(area);
            continue;
        }
        if used.x > area.x && used.x < area.right() {
            next.push(Rect { x: area.x, y: area.y, w: used.x - area.x, h: area.h });
        }
        if used.right() < area.right() {
            next.push(Rect { x: used.right(), y: area.y, w: area.right() - used.right(), h: area.h });
        }
        if used.y > area.y && used.y < area.bottom() {
            next.push(Rect { x: area.x, y: area.y, w: area.w, h: used.y - area.y });
        }
        if used.bottom() < area.bottom() {
            next.push(Rect { x: area.x, y: used.bottom(), w: area.w, h: area.bottom() - used.bottom() });
        }
    }

    let mut keep = vec![true; next.len()];
    for i in 0..next.len() {
        if !keep[i] { continue; }
        for j in 0..next.len() {
            if i != j && keep[j] && next[i].contains(next[j]) {
                keep[j] = false;
            }
        }
    }
    *free = next.into_iter().zip(keep).filter_map(|(r, keep)| if keep && r.w > 0 && r.h > 0 { Some(r) } else { None }).collect();
}

fn pack_fixed<T: Copy>(items: &[PackingRectangle<T>], width: u32, height: u32) -> Option<(u32, u32, Vec<FitRect>)> {
    let mut ordered = items.to_vec();
    ordered.sort_by(|a, b| {
        (b.width as u64 * b.height as u64)
            .cmp(&(a.width as u64 * a.height as u64))
            .then_with(|| b.width.max(b.height).cmp(&a.width.max(a.height)))
            .then_with(|| b.height.cmp(&a.height))
    });

    let mut free = vec![Rect { x: 0, y: 0, w: width, h: height }];
    let mut placed = Vec::with_capacity(ordered.len());
    let mut used_w = 0;
    let mut used_h = 0;

    for item in ordered {
        let mut best: Option<(usize, u32, u32, u32)> = None;
        for (index, area) in free.iter().enumerate() {
            if item.width > area.w || item.height > area.h { continue; }
            let leftover_w = area.w - item.width;
            let leftover_h = area.h - item.height;
            let score1 = leftover_w.min(leftover_h);
            let score2 = leftover_w.max(leftover_h);
            let score = (score1, score2, area.y, area.x);
            if best.map_or(true, |(_, a, b, y, x)| score < (a, b, y, x)) {
                best = Some((index, score1, score2, area.y, area.x));
            }
        }
        let (_, _, _, y, x) = best?;
        let used = Rect { x, y, w: item.width, h: item.height };
        split_free_rectangles(&mut free, used);
        used_w = used_w.max(used.right());
        used_h = used_h.max(used.bottom());
        placed.push(FitRect::new(x, y, item.width, item.height, item.id as u64));
    }
    Some((used_w, used_h, placed))
}

/// MaxRects Best Short Side Fit with a bounded width search.
/// Rotation is deliberately disabled: Sparrow XML frame metadata has no
/// portable rotation flag, so placements must retain their source orientation.
pub fn pack(items: &[PackingRectangle<u64>]) -> Result<(u32, u32, Vec<FitRect>), PackError> {
    if items.is_empty() { return Ok((0, 0, Vec::new())); }
    let area: u64 = items.iter().map(|r| r.width as u64 * r.height as u64).sum();
    let min_width = items.iter().map(|r| r.width).max().unwrap_or(1);
    let max_width: u32 = items.iter().map(|r| r.width).sum();
    let max_height: u32 = items.iter().map(|r| r.height).sum();
    let root = (area as f64).sqrt().ceil() as u32;

    let mut widths = vec![min_width, max_width];
    for step in 0..=48 {
        let ratio = 0.5_f64 * (4.0_f64).powf(step as f64 / 48.0);
        let width = ((root as f64 * ratio).round() as u32).clamp(min_width, max_width);
        widths.push(width);
    }
    widths.sort_unstable();
    widths.dedup();

    let mut best: Option<(u64, u32, u32, Vec<FitRect>)> = None;
    for width in widths {
        let lower = ((area + width as u64 - 1) / width as u64) as u32;
        let mut low = items.iter().map(|r| r.height).max().unwrap_or(1).max(lower);
        let mut high = max_height;
        if low > high { continue; }

        if pack_fixed(items, width, high).is_none() { continue; }
        while low < high {
            let mid = low + (high - low) / 2;
            if pack_fixed(items, width, mid).is_some() { high = mid; }
            else { low = mid + 1; }
        }

        if let Some((used_w, used_h, placements)) = pack_fixed(items, width, low) {
            let sheet_area = used_w as u64 * used_h as u64;
            let candidate = (sheet_area, used_w.max(used_h), used_w.min(used_h), placements);
            if best.as_ref().map_or(true, |current| {
                (candidate.0, candidate.1, candidate.2) < (current.0, current.1, current.2)
            }) {
                best = Some(candidate);
            }
        }
    }

    best.map(|(_, _, _, placements)| {
        let width = placements.iter().map(|r| r.x + r.width).max().unwrap_or(0);
        let height = placements.iter().map(|r| r.y + r.height).max().unwrap_or(0);
        (width, height, placements)
    }).ok_or(PackError)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn packs_without_overlaps_and_preserves_ids() {
        let items = vec![
            PackingRectangle { width: 8, height: 4, id: 1u64 },
            PackingRectangle { width: 4, height: 8, id: 2u64 },
            PackingRectangle { width: 4, height: 4, id: 3u64 },
            PackingRectangle { width: 2, height: 6, id: 4u64 },
        ];
        let (_, _, placed) = pack(&items).unwrap();
        assert_eq!(placed.len(), items.len());
        for i in 0..placed.len() {
            for j in (i + 1)..placed.len() {
                let a = &placed[i];
                let b = &placed[j];
                assert!(a.x + a.width <= b.x || b.x + b.width <= a.x ||
                    a.y + a.height <= b.y || b.y + b.height <= a.y);
            }
        }
        for item in items {
            assert!(placed.iter().any(|p| p.id == item.id));
        }
    }

    #[test]
    fn empty_input_is_valid() {
        let result = pack(&[]).unwrap();
        assert_eq!((result.0, result.1, result.2.len()), (0, 0, 0));
    }
}
