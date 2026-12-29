import { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  Alert,
  Platform,
  Image,
  KeyboardAvoidingView,
  ToastAndroid,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';
import * as Icons from '../assets';
import { spacing, radius, CURRENCY, getCategoryColor, numeric } from '../assets/theme';
import { getCategories, addExpense, getExpenseById, updateExpense, deleteExpense, toDay } from '../src/db/queries';
import { useTheme } from '../src/context/ThemeContext';
import { makeCommonStyles } from '../src/styles/common';

const formatShortDate = (d) =>
  d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

export default function AddExpenseScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const isEdit = Boolean(id);
  const { colors, isDark, fonts, type } = useTheme();
  const styles = useMemo(() => makeStyles(colors, fonts, type), [colors, fonts, type]);

  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date());
  const [showDate, setShowDate] = useState(false);
  const [note, setNote] = useState('');
  const [photoUri, setPhotoUri] = useState(null);
  const [saving, setSaving] = useState(false);
  const [amountFocused, setAmountFocused] = useState(!isEdit);
  const photoUriRef = useRef(null);
  const originalPhotoRef = useRef(null);
  const savedRef = useRef(false);

  const removeFile = (uri) => {
    if (!uri) return;
    try {
      new File(uri).delete();
    } catch { }
  };

  useEffect(() => {
    photoUriRef.current = photoUri;
  }, [photoUri]);

  useEffect(() => () => {
    if (!savedRef.current && photoUriRef.current && photoUriRef.current !== originalPhotoRef.current) {
      removeFile(photoUriRef.current);
    }
  }, []);

  useEffect(() => {
    getCategories(db).then(setCategories);
    if (id) {
      getExpenseById(db, Number(id)).then((exp) => {
        if (!exp) return;
        setAmount(String(exp.amount));
        setCategoryId(exp.category_id);
        const [y, m, d] = exp.date.split('-').map(Number);
        setDate(new Date(y, m - 1, d));
        setNote(exp.note || '');
        setPhotoUri(exp.photo_uri || null);
        originalPhotoRef.current = exp.photo_uri || null;
      });
    }
  }, [db, id]);

  const onAmountChange = (txt) => {
    const normalized = txt.replace(',', '.');
    if (/^\d*(\.\d{0,2})?$/.test(normalized)) {
      setAmount(normalized);
    }
  };

  const value = Number(amount);
  const canSave = value > 0 && Number.isFinite(value) && categoryId !== null && !saving;

  const pickPhoto = async (useCamera) => {
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Please allow access to add a photo.');
      return;
    }
    const res = useCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.8 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (res.canceled || !res.assets?.[0]?.uri) return;

    const src = new File(res.assets[0].uri);
    const dest = new File(Paths.document, `expense_${Date.now()}.jpg`);
    src.copy(dest);
    if (photoUri && photoUri !== originalPhotoRef.current) removeFile(photoUri);
    setPhotoUri(dest.uri);
  };

  const choosePhoto = () => {
    Alert.alert('Add photo', 'Choose a source', [
      { text: 'Camera', onPress: () => pickPhoto(true) },
      { text: 'Gallery', onPress: () => pickPhoto(false) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = { amount: value, categoryId, date: toDay(date), note: note.trim(), photoUri };
      if (isEdit) {
        await updateExpense(db, { id: Number(id), ...payload });
        if (originalPhotoRef.current && originalPhotoRef.current !== photoUri) {
          removeFile(originalPhotoRef.current);
        }
      } else {
        await addExpense(db, payload);
        if (Platform.OS === 'android') ToastAndroid.show('Saved', ToastAndroid.SHORT);
      }
      savedRef.current = true;
      router.back();
    } catch {
      Alert.alert('Error', 'Could not save expense. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert('Delete expense?', "This can't be undone.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteExpense(db, Number(id));
          removeFile(originalPhotoRef.current);
          savedRef.current = true;
          router.back();
        },
      },
    ]);
  };

  const todayStr = toDay();
  const yestDate = new Date();
  yestDate.setDate(yestDate.getDate() - 1);
  const yestStr = toDay(yestDate);
  const curStr = toDay(date);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={8} accessibilityLabel="Close">
            <Icons.Close fill={colors.charcoal} width={22} height={22} />
          </Pressable>
          <Text style={styles.headerTitle}>{isEdit ? 'Edit expense' : 'Add expense'}</Text>
          {isEdit ? (
            <Pressable onPress={confirmDelete} hitSlop={8} accessibilityLabel="Delete expense">
              <Icons.Delete fill={colors.expense} width={22} height={22} />
            </Pressable>
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.amountWrap}>
            <Text style={styles.amountLabel}>Amount</Text>
            <View style={styles.amountRow}>
              <Text style={[styles.currency, amount.length > 0 && { color: colors.expense }]}>{CURRENCY}</Text>
              <TextInput
                style={[styles.amountInput, amount.length > 0 && { color: colors.expense }]}
                value={amount}
                onChangeText={onAmountChange}
                onFocus={() => setAmountFocused(true)}
                onBlur={() => setAmountFocused(false)}
                keyboardType="decimal-pad"
                placeholder={amountFocused ? '' : '0'}
                placeholderTextColor={colors.textSecondary}
                selectionColor={colors.tabActive}
                autoFocus={!isEdit}
              />
            </View>
          </View>

          <Text style={styles.sectionLabel}>Category</Text>
          <View style={styles.catGrid}>
            {categories.map((c) => {
              const Icon = Icons[c.icon] || Icons.Others;
              const catColor = getCategoryColor(c.color, isDark);
              const selected = categoryId === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => setCategoryId(c.id)}
                  style={({ pressed }) => [
                    styles.catTile,
                    selected && {
                      borderWidth: 2,
                      borderColor: catColor,
                      backgroundColor: `${catColor}${isDark ? '29' : '20'}`,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={[styles.catBadge, { backgroundColor: `${catColor}${isDark ? '29' : '20'}` }]}>
                    <Icon fill={catColor} width={22} height={22} />
                  </View>
                  <Text style={styles.catName} numberOfLines={1}>{c.name}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.card}>
            <View style={styles.cardSection}>
              <Pressable style={styles.dateRow} onPress={() => setShowDate(true)}>
                <Icons.DateIcon fill={colors.charcoal} width={20} height={20} />
                <Text style={styles.dateText}>{formatShortDate(date)}</Text>
              </Pressable>
              <View style={styles.dateChips}>
                {[
                  ['Today', new Date(), curStr === todayStr],
                  ['Yesterday', yestDate, curStr === yestStr],
                ].map(([label, d, active]) => (
                  <Pressable
                    key={label}
                    onPress={() => setDate(d)}
                    style={[styles.dateChip, active && { backgroundColor: colors.charcoal, borderColor: colors.charcoal }]}
                  >
                    <Text style={[styles.dateChipText, active && { color: colors.onCharcoal }]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              {showDate && (
                <DateTimePicker
                  value={date}
                  mode="date"
                  maximumDate={new Date()}
                  onChange={(_, selected) => {
                    setShowDate(Platform.OS === 'ios');
                    if (selected) setDate(selected);
                  }}
                />
              )}
            </View>

            <View style={[styles.cardSection, styles.divider]}>
              <TextInput
                style={styles.noteInput}
                value={note}
                onChangeText={setNote}
                placeholder="What was it for? (optional)"
                placeholderTextColor={colors.textSecondary}
              />
            </View>

            <View style={[styles.cardSection, styles.divider]}>
              {photoUri ? (
                <View style={styles.previewWrap}>
                  <Image source={{ uri: photoUri }} style={styles.preview} />
                  <Pressable
                    style={styles.removePhoto}
                    accessibilityLabel="Remove photo"
                    accessibilityRole="button"
                    onPress={() => {
                      if (photoUri !== originalPhotoRef.current) removeFile(photoUri);
                      setPhotoUri(null);
                    }}
                  >
                    <Icons.Close fill={colors.onCharcoal} width={16} height={16} />
                  </Pressable>
                </View>
              ) : (
                <Pressable style={styles.dateRow} onPress={choosePhoto}>
                  <Icons.Camera fill={colors.charcoal} width={20} height={20} />
                  <Text style={styles.dateText}>Add photo (optional)</Text>
                </Pressable>
              )}
            </View>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          {!canSave && !saving && (
            <Text style={{ ...fonts.regular, fontSize: type.sm, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.xs }} accessibilityLiveRegion="polite">
              {!(value > 0 && Number.isFinite(value)) ? 'Enter an amount' : 'Choose a category'}
            </Text>
          )}
          <Pressable
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: canSave ? colors.tabActive : isDark ? '#2A333F' : '#E5E7EB' },
              pressed && canSave && styles.pressed,
            ]}
            disabled={!canSave}
            onPress={save}
          >
            <Text style={[styles.buttonText, { color: canSave ? (isDark ? '#0F1318' : '#FFFFFF') : colors.textSecondary }]}>
              {isEdit ? 'Update expense' : 'Save expense'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors, fonts, type) =>
  StyleSheet.create({
    ...makeCommonStyles(colors),
    flex: {
      flex: 1,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 4,
    },
    headerTitle: {
      ...fonts.bold,
      fontSize: type.stat,
      color: colors.textPrimary,
    },
    headerSpacer: {
      width: 22,
    },
    content: {
      padding: spacing.md,
      gap: spacing.sm,
    },
    amountWrap: {
      alignItems: 'center',
      paddingVertical: 0,
      gap: 2,
    },
    amountLabel: {
      ...fonts.regular,
      fontSize: type.sm,
      color: colors.textSecondary,
    },
    amountRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    currency: {
      ...fonts.bold,
      fontSize: type.amount,
      color: colors.textSecondary,
      ...numeric,
    },
    amountInput: {
      ...fonts.bold,
      fontSize: type.amount,
      color: colors.textSecondary,
      minWidth: 40,
      textAlign: 'center',
      padding: 0,
      ...numeric,
    },
    sectionLabel: {
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.textPrimary,
    },
    catGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    catTile: {
      width: '31%',
      minHeight: 76,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.xs + 2,
      paddingHorizontal: spacing.xs,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.card,
    },
    catBadge: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
    },
    catName: {
      ...fonts.semibold,
      fontSize: type.sm,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    pressed: {
      opacity: 0.85,
      transform: [{ scale: 0.97 }],
    },
    cardSection: {
      padding: spacing.md,
      gap: spacing.sm,
    },
    dateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    dateText: {
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.textPrimary,
    },
    dateChips: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    dateChip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs + 2,
      borderRadius: radius.chip,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    dateChipText: {
      ...fonts.semibold,
      fontSize: type.sm,
      color: colors.textPrimary,
    },
    noteInput: {
      ...fonts.regular,
      fontSize: type.body,
      color: colors.textPrimary,
      padding: 0,
    },
    previewWrap: {
      position: 'relative',
      alignSelf: 'flex-start',
    },
    preview: {
      width: 100,
      height: 100,
      borderRadius: radius.input,
    },
    removePhoto: {
      position: 'absolute',
      top: 6,
      right: 6,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.charcoal,
      alignItems: 'center',
      justifyContent: 'center',
    },
    footer: {
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.background,
    },
    button: {
      borderRadius: radius.button,
      padding: spacing.md,
      alignItems: 'center',
    },
    buttonText: {
      ...fonts.semibold,
      fontSize: type.body,
    },
  });
