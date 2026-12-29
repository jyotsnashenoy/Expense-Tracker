import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, FlatList, Modal, PanResponder, Animated, StyleSheet, Alert, Platform, AccessibilityInfo } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { File } from 'expo-file-system';
import * as Icons from '../../assets';
import { spacing, radius, formatMoney, getCategoryColor, numeric } from '../../assets/theme';
import { getAllExpenses, deleteExpense, getCategories, groupExpensesByDate, toDay } from '../../src/db/queries';
import { useTheme } from '../../src/context/ThemeContext';
import { makeCommonStyles } from '../../src/styles/common';
import ExpenseRow from '../../src/components/ExpenseRow';

const fmtSheetDate = (d) =>
  d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function TransactionsScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const params = useLocalSearchParams();
  const { colors, isDark, fonts, type } = useTheme();
  const styles = useMemo(() => makeStyles(colors, fonts, type), [colors, fonts, type]);
  const [allItems, setAllItems] = useState(null);
  const [categories, setCategories] = useState([]);
  const [dateMode, setDateMode] = useState('month'); // 'month' | 'range'
  const [selectedCat, setSelectedCat] = useState(null);
  const [fromDate, setFromDate] = useState(new Date());
  const [toDate, setToDate] = useState(new Date());
  const [draftFrom, setDraftFrom] = useState(new Date());
  const [draftTo, setDraftTo] = useState(new Date());
  const [pickerTarget, setPickerTarget] = useState(null);
  const [sheet, setSheet] = useState(null); // 'category' | 'range' | null
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState('');

  const slideY = useRef(new Animated.Value(400)).current;

  const openSheet = (name) => {
    setSheet(name);
    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (reduceMotion) {
        slideY.setValue(0);
      } else {
        slideY.setValue(400);
        Animated.timing(slideY, { toValue: 0, duration: 220, useNativeDriver: true }).start();
      }
    });
  };

  const closeSheet = () => {
    setPickerTarget(null);
    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (reduceMotion) {
        setSheet(null);
      } else {
        Animated.timing(slideY, { toValue: 400, duration: 180, useNativeDriver: true }).start(() => {
          setSheet(null);
        });
      }
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 8,
      onPanResponderRelease: (_, g) => {
        if (g.dy > 60) closeSheet();
      },
    })
  ).current;

  useEffect(() => {
    if (params.categoryName) {
      setSelectedCat({ id: Number(params.categoryId), name: String(params.categoryName) });
    }
    if (params.from && params.to) {
      const [fy, fm, fd] = String(params.from).split('-').map(Number);
      const [ty, tm, td] = String(params.to).split('-').map(Number);
      setFromDate(new Date(fy, fm - 1, fd));
      setToDate(new Date(ty, tm - 1, td));
      setDateMode('range');
    }
  }, [params.categoryId, params.categoryName, params.from, params.to]);

  const load = useCallback(() => {
    getAllExpenses(db).then(setAllItems);
    getCategories(db).then(setCategories);
  }, [db]);

  useFocusEffect(load);

  const dayGroups = useMemo(() => {
    if (!allItems) return [];
    const monthPrefix = toDay().slice(0, 7);
    const fromStr = toDay(fromDate);
    const toStr = toDay(toDate);
    const q = query.trim().toLowerCase();
    const filtered = allItems.filter((item) => {
      if (dateMode === 'month' && !item.date.startsWith(monthPrefix)) return false;
      if (dateMode === 'range' && (item.date < fromStr || item.date > toStr)) return false;
      if (selectedCat && item.name !== selectedCat.name) return false;
      if (q && !item.name.toLowerCase().includes(q) && !(item.note || '').toLowerCase().includes(q)) return false;
      return true;
    });
    return groupExpensesByDate(filtered);
  }, [allItems, dateMode, selectedCat, fromDate, toDate, query]);

  const confirmDelete = (item) => {
    Alert.alert('Delete expense?', `${item.name}${item.note ? ` · ${item.note}` : ''}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteExpense(db, item.id);
          if (item.photo_uri) {
            try {
              new File(item.photo_uri).delete();
            } catch { }
          }
          load();
        },
      },
    ]);
  };

  const applyPreset = (key) => {
    const now = new Date();
    if (key === 'today') {
      setDraftFrom(now);
      setDraftTo(now);
    } else if (key === 'week') {
      const f = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      setDraftFrom(f);
      setDraftTo(now);
    } else if (key === 'month') {
      setDraftFrom(new Date(now.getFullYear(), now.getMonth(), 1));
      setDraftTo(now);
    } else if (key === 'lastMonth') {
      setDraftFrom(new Date(now.getFullYear(), now.getMonth() - 1, 1));
      setDraftTo(new Date(now.getFullYear(), now.getMonth(), 0));
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        data={dayGroups}
        keyExtractor={(g) => g.date}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.headerWrap}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>Transactions</Text>
              <Pressable onPress={() => { setShowSearch((s) => !s); setQuery(''); }} hitSlop={8} accessibilityLabel="Search transactions" accessibilityRole="button">
                <Icons.Search fill={colors.charcoal} width={22} height={22} />
              </Pressable>
            </View>
            {showSearch && (
              <TextInput
                style={styles.searchInput}
                value={query}
                onChangeText={setQuery}
                placeholder="Search by category or note..."
                placeholderTextColor={colors.textSecondary}
                autoFocus
              />
            )}
            <View style={styles.pills}>
              <Pressable
                onPress={() => setDateMode('month')}
                style={[styles.pill, dateMode === 'month' && { backgroundColor: colors.charcoal, borderColor: colors.charcoal }]}
              >
                <Text style={[styles.pillText, dateMode === 'month' && { color: colors.onCharcoal }]}>This month</Text>
              </Pressable>
              <Pressable
                onPress={() => openSheet('category')}
                style={[styles.pill, selectedCat && { backgroundColor: colors.charcoal, borderColor: colors.charcoal }]}
              >
                <Text style={[styles.pillText, selectedCat && { color: colors.onCharcoal }]}>
                  {selectedCat ? selectedCat.name : 'Category'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => { setDraftFrom(fromDate); setDraftTo(toDate); openSheet('range'); }}
                style={[styles.pill, dateMode === 'range' && { backgroundColor: colors.charcoal, borderColor: colors.charcoal }]}
              >
                <Text style={[styles.pillText, dateMode === 'range' && { color: colors.onCharcoal }]}>
                  {dateMode === 'range' ? `${toDay(fromDate).slice(5)} – ${toDay(toDate).slice(5)}` : 'Date range'}
                </Text>
              </Pressable>
            </View>
          </View>
        }
        ListEmptyComponent={
          allItems === null ? null : (
            <View style={styles.emptyCard}>
              <Text style={styles.muted}>
                {allItems.length === 0 ? 'No expenses yet. Tap + to add one.' : 'No matching expenses.'}
              </Text>
            </View>
          )
        }
        renderItem={({ item: group }) => (
          <View style={styles.groupWrap}>
            {group.monthLabel ? <Text style={styles.monthHeader}>{group.monthLabel}</Text> : null}
            <View style={styles.dayRow}>
              <Text style={styles.dayLabel}>{group.dayLabel}</Text>
              <Text style={styles.dayTotal}>{formatMoney(group.total)}</Text>
            </View>
            <View style={styles.dayCard}>
              {group.data.map((exp, idx) => (
                <View key={exp.id} style={idx > 0 && styles.divider}>
                  <ExpenseRow
                    item={exp}
                    inCard
                    onPress={() => router.push({ pathname: '/add', params: { id: String(exp.id) } })}
                    onLongPress={() => confirmDelete(exp)}
                  />
                </View>
              ))}
            </View>
          </View>
        )}
      />

      <Pressable style={styles.fab} onPress={() => router.push('/add')} accessibilityLabel="Add expense">
        <Icons.Plus fill={colors.fabIcon} width={28} height={28} />
      </Pressable>

      <Modal visible={sheet === 'category'} transparent animationType="fade" statusBarTranslucent onRequestClose={closeSheet}>
        <Pressable style={styles.sheetBackdrop} onPress={closeSheet}>
          <Animated.View style={[styles.sheet, { transform: [{ translateY: slideY }] }]} onStartShouldSetResponder={() => true}>
            <View {...panResponder.panHandlers} style={styles.sheetTop}>
              <View style={styles.handle} />
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>Select category</Text>
                <Pressable onPress={closeSheet} hitSlop={8} accessibilityLabel="Close" accessibilityRole="button">
                  <Icons.Close fill={colors.charcoal} width={22} height={22} />
                </Pressable>
              </View>
            </View>
            <View style={styles.catGrid}>
              {categories.map((c) => {
                const Icon = Icons[c.icon] || Icons.Others;
                const catColor = getCategoryColor(c.color, isDark);
                const active = selectedCat?.id === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => { setSelectedCat(c); closeSheet(); }}
                    style={[
                      styles.catTile,
                      active && { borderColor: catColor, backgroundColor: `${catColor}${isDark ? '29' : '20'}` },
                    ]}
                  >
                    <Icon fill={catColor} width={24} height={24} />
                    <Text style={styles.catTileText} numberOfLines={1}>{c.name}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable style={styles.clearBtn} onPress={() => { setSelectedCat(null); closeSheet(); }}>
              <Text style={styles.pillText}>Show all categories</Text>
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>

      <Modal visible={sheet === 'range'} transparent animationType="fade" statusBarTranslucent onRequestClose={closeSheet}>
        <Pressable style={styles.sheetBackdrop} onPress={closeSheet}>
          <Animated.View style={[styles.sheet, { transform: [{ translateY: slideY }] }]} onStartShouldSetResponder={() => true}>
            <View {...panResponder.panHandlers} style={styles.sheetTop}>
              <View style={styles.handle} />
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>Date range</Text>
                <Pressable onPress={closeSheet} hitSlop={8} accessibilityLabel="Close" accessibilityRole="button">
                  <Icons.Close fill={colors.charcoal} width={22} height={22} />
                </Pressable>
              </View>
            </View>
            <View style={styles.presets}>
              {[
                ['today', 'Today'],
                ['week', 'Last 7 days'],
                ['month', 'This month'],
                ['lastMonth', 'Last month'],
              ].map(([k, label]) => (
                <Pressable key={k} style={styles.pill} onPress={() => applyPreset(k)}>
                  <Text style={styles.pillText}>{label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.datePair}>
              <Pressable style={styles.dateBox} onPress={() => setPickerTarget('from')}>
                <Text style={styles.muted}>From</Text>
                <Text style={styles.dateVal}>{fmtSheetDate(draftFrom)}</Text>
              </Pressable>
              <Pressable style={styles.dateBox} onPress={() => setPickerTarget('to')}>
                <Text style={styles.muted}>To</Text>
                <Text style={styles.dateVal}>{fmtSheetDate(draftTo)}</Text>
              </Pressable>
            </View>
            {pickerTarget && (
              <DateTimePicker
                value={pickerTarget === 'from' ? draftFrom : draftTo}
                mode="date"
                minimumDate={pickerTarget === 'to' ? draftFrom : undefined}
                maximumDate={new Date()}
                onChange={(_, d) => {
                  const target = pickerTarget;
                  setPickerTarget(Platform.OS === 'ios' ? target : null);
                  if (d) {
                    if (target === 'from') {
                      setDraftFrom(d);
                      if (toDay(draftTo) < toDay(d)) setDraftTo(d);
                    } else {
                      setDraftTo(d);
                    }
                  }
                }}
              />
            )}
            <Pressable
              style={[styles.applyBtn, { backgroundColor: colors.tabActive }]}
              onPress={() => {
                setFromDate(draftFrom);
                setToDate(draftTo);
                setDateMode('range');
                closeSheet();
              }}
            >
              <Text style={[styles.applyText, { color: isDark ? '#0F1318' : '#FFFFFF' }]}>Apply</Text>
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const makeStyles = (colors, fonts, type) =>
  StyleSheet.create({
    ...makeCommonStyles(colors),
    content: {
      padding: spacing.md,
      paddingBottom: 96,
      gap: spacing.sm,
    },
    headerWrap: {
      gap: spacing.sm,
      marginBottom: spacing.xs,
    },
    titleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    title: {
      ...fonts.bold,
      fontSize: type.display,
      color: colors.textPrimary,
    },
    searchInput: {
      ...fonts.regular,
      fontSize: type.body,
      color: colors.textPrimary,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.input,
      padding: spacing.sm + 4,
    },
    pills: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    pill: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs + 2,
      borderRadius: radius.chip,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    pillText: {
      ...fonts.semibold,
      fontSize: type.sm,
      color: colors.textPrimary,
    },
    muted: {
      ...fonts.regular,
      color: colors.textSecondary,
      fontSize: type.xs,
    },
    groupWrap: {
      marginTop: spacing.xs,
      gap: spacing.xs,
    },
    monthHeader: {
      ...fonts.bold,
      fontSize: type.sm,
      color: colors.textSecondary,
      textTransform: 'uppercase',
    },
    dayRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    dayLabel: {
      ...fonts.semibold,
      fontSize: type.sm,
      color: colors.textSecondary,
    },
    dayTotal: {
      ...fonts.semibold,
      fontSize: type.sm,
      color: colors.textSecondary,
      textAlign: 'right',
      ...numeric,
    },
    dayCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    sheetBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: spacing.md,
      paddingBottom: spacing.lg + 8,
      gap: spacing.md,
    },
    sheetTop: {
      gap: spacing.sm,
    },
    handle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
      alignSelf: 'center',
    },
    sheetHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    sheetTitle: {
      ...fonts.bold,
      fontSize: type.stat,
      color: colors.textPrimary,
    },
    catGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    catTile: {
      width: '31%',
      alignItems: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.xs,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    catTileText: {
      ...fonts.semibold,
      fontSize: type.sm,
      color: colors.textPrimary,
    },
    clearBtn: {
      alignItems: 'center',
      paddingVertical: spacing.sm,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: colors.border,
    },
    presets: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    datePair: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    dateBox: {
      flex: 1,
      padding: spacing.md,
      borderRadius: radius.input,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 2,
    },
    dateVal: {
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.textPrimary,
    },
    applyBtn: {
      borderRadius: radius.button,
      padding: spacing.md,
      alignItems: 'center',
    },
    applyText: {
      ...fonts.semibold,
      fontSize: type.body,
    },
  });
