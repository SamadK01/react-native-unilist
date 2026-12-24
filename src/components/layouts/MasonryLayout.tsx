import React, { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

/** Props for {@link MasonryLayout}. @example `<MasonryLayout columns={2}>{cards}</MasonryLayout>` */
export interface MasonryLayoutProps<ItemT = unknown> {
  /** Card elements assigned across columns (optional when using `data` + `renderItem`). */
  children?: React.ReactNode;
  /** Optional typed data array; renders with `renderItem`. */
  data?: readonly ItemT[];
  /** Renders one masonry item when `data` is passed. */
  renderItem?: (item: ItemT, index: number) => React.ReactNode;
  /** Key extractor for `data` mode. */
  keyExtractor?: (item: ItemT, index: number) => string;
  /** Optional height estimator enabling true shortest-column balancing. */
  getItemHeight?: (item: ItemT, index: number) => number;
  /** Optional array of estimated heights matching children order for shortest-column balancing. */
  estimatedHeights?: readonly number[];
  /** Number of visual columns; values below 1 clamp to 1. */
  columns?: number;
  /** Horizontal and vertical cell gap in points. */
  spacing?: number;
  /** Native style applied to the masonry container. */
  style?: StyleProp<ViewStyle>;
  /** NativeWind class forwarded to the masonry container. */
  className?: string;
}

/**
 * Synchronous, zero-flash multi-column masonry layout with optional shortest-column balancing.
 *
 * @example
 * ```tsx
 * <MasonryLayout columns={2} data={photos} getItemHeight={p => p.height} renderItem={renderPhoto} />
 * ```
 */
export function MasonryLayout<ItemT = unknown>({
  children,
  data,
  renderItem,
  keyExtractor,
  getItemHeight,
  estimatedHeights,
  columns = 2,
  spacing = 8,
  style,
  className,
}: MasonryLayoutProps<ItemT>): React.ReactElement {
  const safeColumns = Math.max(1, Math.floor(columns));

  const distributed = useMemo(() => {
    const cols: { key: string; node: React.ReactNode }[][] = Array.from({ length: safeColumns }, () => []);
    const heights = new Array<number>(safeColumns).fill(0);

    const pickColumn = (index: number, itemHeight?: number): number => {
      if (itemHeight === undefined) return index % safeColumns;
      let shortest = 0;
      for (let c = 1; c < safeColumns; c++) {
        if ((heights[c] ?? 0) < (heights[shortest] ?? 0)) shortest = c;
      }
      heights[shortest] = (heights[shortest] ?? 0) + Math.max(1, itemHeight) + spacing;
      return shortest;
    };

    if (data && renderItem) {
      data.forEach((item, index) => {
        const est = getItemHeight ? getItemHeight(item, index) : estimatedHeights?.[index];
        const colIdx = pickColumn(index, est);
        cols[colIdx]?.push({
          key: keyExtractor ? keyExtractor(item, index) : String(index),
          node: renderItem(item, index),
        });
      });
    } else {
      const childrenArray = React.Children.toArray(children);
      childrenArray.forEach((child, index) => {
        const colIdx = pickColumn(index, estimatedHeights?.[index]);
        cols[colIdx]?.push({ key: String(index), node: child });
      });
    }

    return cols;
  }, [children, data, estimatedHeights, getItemHeight, keyExtractor, renderItem, safeColumns, spacing]);

  return (
    <View style={[{ flexDirection: 'row' }, style]} {...({ className } as object)}>
      {distributed.map((column, columnIndex) => (
        <View
          key={columnIndex}
          style={{
            flex: 1,
            marginRight: columnIndex < safeColumns - 1 ? spacing / 2 : 0,
            marginLeft: columnIndex > 0 ? spacing / 2 : 0,
          }}
        >
          {column.map((cell, cellIndex) => (
            <View
              key={cell.key}
              style={{
                marginBottom: cellIndex < column.length - 1 ? spacing : 0,
              }}
            >
              {cell.node}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
