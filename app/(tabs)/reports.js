import { useCallback, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G } from 'react-native-svg';
import * as Icons from '../../assets';
import { fonts, spacing, radius, formatMoney, getCategoryColor } from '../../assets/theme';
import { getPeriodTotalRange, getPeriodByCategoryRange, getMonthlyTrend, toDay } from '../../src/db/queries';
import { useTheme } from '../../src/context/ThemeContext';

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
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [period, setPeriod] = useState('month');
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [rows, setRows] = useState([]);
  const [trend, setTrend] = useState([]);

  const range = useMemo(() => getRange(period, offset), [period, offset]);

  useFocusEffect(
    useCallback(() => {
      getPeriodTotalRange(db, range.start, range.end).then(setTotal);
      getPeriodByCategoryRange(db, range.start, range.end).then(setRows);

      const d = new Date();
      const since = new Date(d.getFullYear(), d.getMonth() - 5, 1);
      const sinceMonth = toDay(since).slice(0, 7);
      getMonthlyTrend(db, sinceMonth).then((data) => {
        const map = new Map(data.map((m) => [m.month, m.total]));
        const bars = [];
        for (let i = 5; i >= 0; i--) {
          const mDate = new Date(d.getFullYear(), d.getMonth() - i, 1);
          const key = toDay(mDate).slice(0, 7);
          bars.push({
            key,
            label: mDate.toLocaleDateString('en-IN', { month: 'short' }),
            total: map.get(key) || 0,
          });
        }
        setTrend(bars);
      });
    }, [db, range.start, range.end])
  );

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
          <Pressable onPress={() => setOffset((o) => o - 1)} hitSlop={10} style={styles.arrowBtn}>
            <Icons.BackArrow fill={colors.charcoal} width={18} height={18} />
          </Pressable>
          <Text style={styles.periodLabel}>{range.label}</Text>
          <Pressable
            onPress={() => offset < 0 && setOffset((o) => o + 1)}
            disabled={offset >= 0}
            hitSlop={10}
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
                {total > 0 &&
                  rows.map((item) => {
                    const seg = (item.total / total) * circ;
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
              <Text style={styles.total}>{formatMoney(total)}</Text>
            </View>
          </View>
        </View>

        {rows.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.muted}>No expenses in this period.</Text>
          </View>
        ) : (
          <View style={styles.catListCard}>
            {rows.map((item, idx) => {
              const Icon = Icons[item.icon] || Icons.Others;
              const catColor = getCategoryColor(item.color, isDark);
              const share = total > 0 ? Math.round((item.total / total) * 100) : 0;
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
                    <Text style={styles.muted}>{share}%</Text>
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
          <Text style={styles.sectionTitle}>Monthly trend (Last 6 months)</Text>
          <View style={styles.trendBars}>
            {trend.map((b) => {
              const h = Math.max((b.total / maxTrend) * 90, b.total > 0 ? 6 : 2);
              return (
                <View key={b.key} style={styles.trendCol}>
                  <View style={styles.trendTrack}>
                    <View style={[styles.trendFill, { height: h, backgroundColor: b.total > 0 ? (isDark ? colors.progressFill : colors.charcoal) : colors.border }]} />
                  </View>
                  <Text style={styles.trendLabel}>{b.label}</Text>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.md, gap: spacing.sm },
    title: { fontFamily: fonts.bold, fontSize: 24, color: colors.textPrimary },
    segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.chip, padding: 4, borderWidth: 1, borderColor: colors.border },
    segBtn: { flex: 1, paddingVertical: spacing.xs + 2, borderRadius: radius.chip, alignItems: 'center' },
    segText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textPrimary },
    periodNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.xs },
    arrowBtn: { padding: spacing.xs },
    periodLabel: { fontFamily: fonts.semibold, fontSize: 15, color: colors.textPrimary },
    chartSection: { paddingVertical: spacing.sm, gap: spacing.xs },
    chartWrap: { alignItems: 'center', justifyContent: 'center', marginVertical: spacing.xs },
    chartCenter: { position: 'absolute', alignItems: 'center' },
    total: { fontFamily: fonts.bold, fontSize: 24, color: colors.textPrimary },
    muted: { fontFamily: fonts.regular, color: colors.textSecondary },
    emptyCard: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: spacing.md },
    catListCard: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
    catItem: { padding: spacing.md, gap: spacing.sm },
    catItemBorder: { borderTopWidth: 1, borderTopColor: colors.border },
    catRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    catName: { flex: 1, fontFamily: fonts.semibold, color: colors.textPrimary },
    catAmount: { fontFamily: fonts.semibold, color: colors.expense },
    barBg: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
    barFill: { height: '100%', borderRadius: 3 },
    trendCard: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.md },
    sectionTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.textPrimary },
    trendBars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 115 },
    trendCol: { flex: 1, alignItems: 'center', gap: spacing.xs },
    trendTrack: { flex: 1, justifyContent: 'flex-end' },
    trendFill: { width: 22, borderRadius: 6 },
    trendLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  });
