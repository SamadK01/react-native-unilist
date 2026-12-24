import React, { useMemo } from 'react';
import { Dimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useViewportWidth } from '../../utils/viewport';

/** Props for {@link GridLayout}. @example `<GridLayout columns={2} spacing={12}>{cards}</GridLayout>` */
export interface GridLayoutProps<ItemT = unknown> {
  /** Cells to place into grid rows (optional when using `data` + `renderItem`). */
  children?: React.ReactNode;
  /** Optional typed data array; renders with `renderItem`. */
  data?: readonly ItemT[];
  /** Renders one typed grid cell when `data` is passed. */
  renderItem?: (item: ItemT, index: number) => React.ReactNode;
  /** Key extractor for `data` mode. */
  keyExtractor?: (item: ItemT, index: number) => string;
  /** Number of cells per row; values below 1 clamp to 1. */
  columns?: number;
  /** Gap and outer padding in points. */
  spacing?: number;
  /** Optional width-to-height ratio applied to every cell. */
  aspectRatio?: number;
  /** Native style applied to the grid container. */
  style?: StyleProp<ViewStyle>;
  /** NativeWind class forwarded to the grid container. */
  className?: string;
}

/**
 * Responsive multi-column grid layout that adapts dynamically to rotation and window resizing.
 *
 * @example
 * ```tsx
 * <GridLayout columns={2} spacing={12}>{tiles}</GridLayout>
 * ```
 */
export function GridLayout<ItemT = unknown>({
  children,
  data,
  renderItem,
  keyExtractor,
  columns = 2,
  spacing = 8,
  aspectRatio,
  style,
  className,
}: GridLayoutProps<ItemT>): React.ReactElement {
  const safeColumns = Math.max(1, Math.floor(columns));
  const viewportWidth = useViewportWidth(Dimensions.get('window').width);
  const itemWidth = Math.max(0, (viewportWidth - spacing * (safeColumns + 1)) / safeColumns);

  const rows = useMemo(() => {
    const elements: { key: string; node: React.ReactNode }[] =
      data && renderItem
        ? data.map((item, idx) => ({ key: keyExtractor ? keyExtractor(item, idx) : String(idx), node: renderItem(item, idx) }))
        : React.Children.toArray(children).map((child, idx) => ({ key: String(idx), node: child }));

    const chunked: { key: string; node: React.ReactNode }[][] = [];
    for (let i = 0; i < elements.length; i += safeColumns) {
      chunked.push(elements.slice(i, i + safeColumns));
    }
    return chunked;
  }, [children, data, keyExtractor, renderItem, safeColumns]);

  return (
    <View style={[{ padding: spacing }, style]} {...({ className } as object)}>
      {rows.map((row, rowIndex) => (
        <View
          key={rowIndex}
          style={{
            flexDirection: 'row',
            marginBottom: rowIndex < rows.length - 1 ? spacing : 0,
          }}
        >
          {row.map((cell, colIndex) => (
            <View
              key={cell.key}
              style={{
                width: itemWidth,
                marginRight: colIndex < safeColumns - 1 ? spacing : 0,
                aspectRatio,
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
