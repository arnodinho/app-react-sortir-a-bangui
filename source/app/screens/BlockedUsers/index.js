import React, {useCallback, useEffect, useState} from 'react';
import {ActivityIndicator, Alert, FlatList, StyleSheet, View} from 'react-native';
import {useDispatch} from 'react-redux';
import {useTranslation} from 'react-i18next';
import {BaseStyle, useTheme} from '@config';
import {Header, SafeAreaView, Icon, Text, Button} from '@components';
import {moderationActions} from '@actions';
import {clearCache} from '@services/cache';
import * as api from '@api';

/** Users blocked from the Report screen; lets the user unblock them. */
export default function BlockedUsers({navigation}) {
  const {colors} = useTheme();
  const {t} = useTranslation();
  const dispatch = useDispatch();
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const [pendingId, setPendingId] = useState(null);

  const load = useCallback(async () => {
    try {
      const response = await api.getBlockedUsers();
      setList(response.data ?? []);
    } catch (e) {
      setError(e.response?.data?.message ?? e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onUnblock = async item => {
    setPendingId(item.id);
    try {
      await api.unblockUser(item.id);
      await clearCache(key => key.includes('|events'));
      dispatch(moderationActions.onUserUnblocked(item.id));
      setList(current => current.filter(({id}) => id !== item.id));
    } catch (e) {
      Alert.alert({
        title: t('unblock'),
        message: e.response?.data?.message ?? e.message,
      });
    }
    setPendingId(null);
  };

  const renderContent = () => {
    if (!list) {
      return (
        <View style={styles.center}>
          {error ? (
            <Text body2 grayColor>
              {error}
            </Text>
          ) : (
            <ActivityIndicator size="large" color={colors.primary} />
          )}
        </View>
      );
    }
    return (
      <FlatList
        contentContainerStyle={styles.content}
        data={list}
        keyExtractor={item => String(item.id)}
        ListEmptyComponent={
          <View style={styles.center}>
            <Text body2 grayColor>
              {t('blocked_users_empty')}
            </Text>
          </View>
        }
        renderItem={({item}) => (
          <View style={[styles.item, {borderBottomColor: colors.border}]}>
            <Text body1 numberOfLines={1} style={styles.flex}>
              {item.name}
            </Text>
            <Button
              outline
              style={styles.button}
              loading={pendingId === item.id}
              disabled={pendingId !== null}
              onPress={() => onUnblock(item)}>
              {t('unblock')}
            </Button>
          </View>
        )}
      />
    );
  };

  return (
    <View style={styles.flex}>
      <Header
        title={t('blocked_users')}
        renderLeft={() => (
          <Icon
            name="arrow-left"
            size={20}
            color={colors.primary}
            enableRTL={true}
          />
        )}
        onPressLeft={() => navigation.goBack()}
      />
      <SafeAreaView style={BaseStyle.safeAreaView} edges={['right', 'left']}>
        {renderContent()}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  content: {padding: 20, flexGrow: 1},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20},
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  button: {height: 40, marginLeft: 10},
});
