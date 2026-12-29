import { useCallback, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G } from 'react-native-svg';
import * as Icons from '../../assets';
import { spacing, radius, formatMoney, getCategoryColor, numeric } from '../../assets/theme';
import { getPeriodTotalRange, getPeriodByCategoryRange, getMonthlyTrend, getDailyTrend, toDay } from '../../src/db/queries';
import { useTheme } from '../../src/context/ThemeContext';
import { makeCommonStyles } from '../../src/styles/common';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'June', 'July', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];

const getRange = (period, offset) => {
  const now = new Date();
  if (period === 'week') {
    const day = now.getDay();
    const diff = day === 0 ? 6 : day - 1;
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff + offset * 7);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    const label = `${start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
    return { start: toDay(start), end: toDay(end), label };
  }
  if (period === 'year') {
    const year = now.getFullYear() + offset;
    return { start: `${year}-01-01`, end: `${year}-12-31`, label: String(year) };
  }
  const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const label = d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  return { start: toDay(d), end: toDay(last), label };
};

export default function ReportsScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, isDark, fonts, type } = useTheme();
  const styles = useMemo(() => makeStyles(colors, fonts, type), [colors, fonts, type]);
  const [period, setPeriod] = useState('month');
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(null);
  const [rows, setRows] = useState(null);
  const [trend, setTrend] = useState([]);

  const range = useMemo(() => getRange(period, offset), [period, offset]);

  useFocusEffect(
    useCallback(() => {
      getPeriodTotalRange(db, range.start, range.end).then(setTotal);
      getPeriodByCategoryRange(db, range.start, range.end).then(setRows);

      if (period === 'week') {
        const [sy, sm, sd] = range.start.split('-').map(Number);
        getDailyTrend(db, range.start, range.end).then((data) => {
          const map = new Map(data.map((d) => [d.day, d.total]));
          const bars = [];
          for (let i = 0; i < 7; i++) {
            const dt = new Date(sy, sm - 1, sd + i);
            const key = toDay(dt);
            bars.push({
              key,
              label: dt.toLocaleDateString('en-IN', { weekday: 'short' }),
              total: map.get(key) || 0,
            });
          }
          setTrend(bars);
        });
      } else if (period === 'year') {
        const year = Number(range.label);
        getMonthlyTrend(db, `${year}-01`, `${year}-12`).then((data) => {
          const map = new Map(data.map((m) => [m.month, m.total]));
          const bars = [];
          for (let m = 0; m < 12; m++) {
            const key = `${year}-${String(m + 1).padStart(2, '0')}`;
            bars.push({
              key,
              label: SHORT_MONTHS[m],
              total: map.get(key) || 0,
            });
          }
          setTrend(bars);
        });
      } else {
        const [ey, em] = range.start.split('-').map(Number);
        const sinceDate = new Date(ey, em - 6, 1);
        const sinceMonth = toDay(sinceDate).slice(0, 7);
        const endMonth = `${ey}-${String(em).padStart(2, '0')}`;
        getMonthlyTrend(db, sinceMonth, endMonth).then((data) => {
          const map = new Map(data.map((m) => [m.month, m.total]));
          const bars = [];
          for (let i = 5; i >= 0; i--) {
            const mDate = new Date(ey, em - 1 - i, 1);
            const key = toDay(mDate).slice(0, 7);
            bars.push({
              key,
              label: SHORT_MONTHS[mDate.getMonth()],
              total: map.get(key) || 0,
            });
          }
          setTrend(bars);
        });
      }
    }, [db, period, range.start, range.end, range.label])
  );

  const safeTotal = total ?? 0;
  const size = 180;
  const stroke = 24;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  let arcOffset = 0;
  const maxTrend = Math.max(...trend.map((t) => t.total), 1);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Reports</Text>

        <View style={styles.segment}>
          {[['week', 'Week'], ['month', 'Month'], ['year', 'Year']].map(([key, label]) => {
            const active = period === key;
            return (
              <Pressable
                key={key}
                onPress={() => { setPeriod(key); setOffset(0); }}
                style={[styles.segBtn, active && { backgroundColor: colors.charcoal }]}
              >
                <Text style={[styles.segText, active && { color: colors.onCharcoal }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.periodNav}>
          <Pressable onPress={() => setOffset((o) => o - 1)} hitSlop={10} style={styles.arrowBtn} accessibilityLabel="Previous period" accessibilityRole="button">
            <Icons.BackArrow fill={colors.charcoal} width={18} height={18} />
          </Pressable>
          <Text style={styles.periodLabel}>{range.label}</Text>
          <Pressable
            onPress={() => offset < 0 && setOffset((o) => o + 1)}
            disabled={offset >= 0}
            hitSlop={10}
            accessibilityLabel="Next period"
            accessibilityRole="button"
            style={[styles.arrowBtn, offset >= 0 && { opacity: 0.3 }]}
          >
            <Icons.CaretRight fill={colors.charcoal} width={18} height={18} />
          </Pressable>
        </View>

        <View style={styles.chartSection}>
          <View style={styles.chartWrap}>
            <Svg width={size} height={size}>
              <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
                <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.border} strokeWidth={stroke} fill="none" />
                {safeTotal > 0 &&
                  (rows || []).map((item) => {
                    const seg = (item.total / safeTotal) * circ;
                    const curOffset = arcOffset;
                    arcOffset += seg;
                    return (
                      <Circle
                        key={item.id}
                        cx={size / 2}
                        cy={size / 2}
                        r={r}
                        stroke={getCategoryColor(item.color, isDark)}
                        strokeWidth={stroke}
                        strokeDasharray={`${seg} ${circ - seg}`}
                        strokeDashoffset={-curOffset}
                        fill="none"
                      />
                    );
                  })}
              </G>
            </Svg>
            <View style={styles.chartCenter}>
              <Text style={styles.muted}>Total spent</Text>
              <Text style={styles.total}>{total === null ? '—' : formatMoney(total)}</Text>
            </View>
          </View>
        </View>

        {rows === null ? null : rows.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.muted}>No expenses in this period.</Text>
          </View>
        ) : (
          <View style={styles.catListCard}>
            {rows.map((item, idx) => {
              const Icon = Icons[item.icon] || Icons.Others;
              const catColor = getCategoryColor(item.color, isDark);
              const share = safeTotal > 0 ? Math.round((item.total / safeTotal) * 100) : 0;
              return (
                <Pressable
                  key={item.id}
                  onPress={() =>
                    router.push({
                      pathname: '/(tabs)/transactions',
                      params: { categoryId: String(item.id), categoryName: item.name, from: range.start, to: range.end },
                    })
                  }
                  style={[styles.catItem, idx > 0 && styles.catItemBorder]}
                >
                  <View style={styles.catRow}>
                    <Icon fill={catColor} width={22} height={22} />
                    <Text style={styles.catName}>{item.name}</Text>
                    <Text style={[styles.muted, numeric]}>{share}%</Text>
                    <Text style={styles.catAmount}>{formatMoney(item.total)}</Text>
                  </View>
                  <View style={styles.barBg}>
                    <View style={[styles.barFill, { width: `${share}%`, backgroundColor: catColor }]} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        <View style={styles.trendCard}>
          <Text style={styles.sectionTitle}>
            {period === 'week' ? 'Weekly trend' : period === 'year' ? 'Yearly trend' : 'Monthly trend (6 months)'}
          </Text>
          <View style={styles.trendBars}>
            {trend.map((b) => {
              const h = Math.max((b.total / maxTrend) * 90, b.total > 0 ? 6 : 2);
              return (
                <View key={b.key} style={styles.trendCol}>
                  <View style={styles.trendTrack}>
                    <View
                      style={[
                        styles.trendFill,
                        { width: period === 'year' ? 14 : 22, height: h, backgroundColor: b.total > 0 ? (isDark ? colors.progressFill : colors.charcoal) : colors.border },
                      ]}
                    />
                  </View>
                  <Text style={styles.trendLabel} numberOfLines={1}>{b.label}</Text>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors, fonts, type) =>
  StyleSheet.create({
    ...makeCommonStyles(colors),
    content: {
      padding: spacing.md,
      gap: spacing.sm,
    },
    title: {
      ...fonts.bold,
      fontSize: type.display,
      color: colors.textPrimary,
    },
    segment: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: radius.chip,
      padding: 4,
      borderWidth: 1,
      borderColor: colors.border,
    },
    segBtn: {
      flex: 1,
      paddingVertical: spacing.xs + 2,
      borderRadius: radius.chip,
      alignItems: 'center',
    },
    segText: {
      ...fonts.semibold,
      fontSize: type.sm,
      color: colors.textPrimary,
    },
    periodNav: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.xs,
    },
    arrowBtn: {
      padding: spacing.xs,
    },
    periodLabel: {
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.textPrimary,
    },
    chartSection: {
      paddingVertical: spacing.sm,
      gap: spacing.xs,
    },
    chartWrap: {
      alignItems: 'center',
      justifyContent: 'center',
      marginVertical: spacing.xs,
    },
    chartCenter: {
      position: 'absolute',
      alignItems: 'center',
    },
    total: {
      ...fonts.bold,
      fontSize: type.display,
      color: colors.textPrimary,
      ...numeric,
    },
    muted: {
      ...fonts.regular,
      fontSize: type.sm,
      color: colors.textSecondary,
    },
    catListCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    catItem: {
      padding: spacing.md,
      gap: spacing.sm,
    },
    catItemBorder: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    catRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    catName: {
      flex: 1,
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.textPrimary,
    },
    catAmount: {
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.expense,
      textAlign: 'right',
      ...numeric,
    },
    barBg: {
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.border,
      overflow: 'hidden',
    },
    barFill: {
      height: '100%',
      borderRadius: 3,
    },
    trendCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.md,
    },
    sectionTitle: {
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.textPrimary,
    },
    trendBars: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      height: 115,
    },
    trendCol: {
      flex: 1,
      alignItems: 'center',
      gap: spacing.xs,
    },
    trendTrack: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    trendFill: {
      borderRadius: 6,
    },
    trendLabel: {
      ...fonts.regular,
      fontSize: type.xs,
      color: colors.textSecondary,
    },
  });
