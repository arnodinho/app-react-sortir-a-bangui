import React, {useEffect} from 'react';
import {createStackNavigator} from '@react-navigation/stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {BaseColor, useTheme, useFont} from '@config';
import {useTranslation} from 'react-i18next';
import {Icon} from '@components';
import {userSelect} from '@selectors';
import {useSelector} from 'react-redux';
import {
  getMessaging,
  onNotificationOpenedApp,
  onMessage,
  getInitialNotification,
} from '@react-native-firebase/messaging';

/* Bottom Screen */
import Home from '@screens/Home';
import Wishlist from '@screens/Wishlist';
import Profile from '@screens/Profile';

/* Stack Screen */
import ThemeSetting from '@screens/ThemeSetting';
import Setting from '@screens/Setting';
import Category from '@screens/Category';
import List from '@screens/List';
import Review from '@screens/Review';
import Feedback from '@screens/Feedback';
import Walkthrough from '@screens/Walkthrough';
import ChangePassword from '@screens/ChangePassword';
import ProfileEdit from '@screens/ProfileEdit';
import ChangeLanguage from '@screens/ChangeLanguage';
import ProductDetail from '@screens/ProductDetail';
import AddPlace from '@screens/AddPlace';
import EventList from '@screens/EventList';
import Report from '@screens/Report';
import BlockedUsers from '@screens/BlockedUsers';
import EventDetail from '@screens/EventDetail';
import AddEvent from '@screens/AddEvent';
import {NotificationModel} from '@models';
import SearchHistory from '../screens/SearchHistory';

const MainStack = createStackNavigator();
const BottomTab = createBottomTabNavigator();

export default function Main({navigation}) {
  useEffect(() => {
    /**
     * handle touch/foreground receive push notification
     * @param {*} data
     */
    const handleNotification = data => {
      const notification = new NotificationModel(data);
     // console.log('handleNotification', notification);
      switch (notification.action) {
        case 'create_post_listar':
        case 'update_post_listar':
          navigation.navigate('ProductDetail', {
            id: notification.id,
          });
          break;

        default:
          break;
      }
    };

    const messagingInstance = getMessaging();

    onNotificationOpenedApp(messagingInstance, remoteMessage => {
      handleNotification(remoteMessage.data);
    });
    onMessage(messagingInstance, remoteMessage => {
      handleNotification(remoteMessage.data);
    });
    getInitialNotification(messagingInstance)
      .then(remoteMessage => {
        if (remoteMessage) {
          handleNotification(remoteMessage.data);
        }
      })
      .catch(error =>
        console.warn('FCM getInitialNotification failed', error?.message),
      );
  }, [navigation]);

  return (
    <MainStack.Navigator
      initialRouteName="BottomTabNavigator"
      screenOptions={{
        headerShown: false,
      }}>
      <MainStack.Screen
        name="BottomTabNavigator"
        component={BottomTabNavigator}
      />
      <MainStack.Screen name="ThemeSetting" component={ThemeSetting} />
      <MainStack.Screen name="Setting" component={Setting} />
      <MainStack.Screen name="Category" component={Category} />
      <MainStack.Screen name="List" component={List} />
      <MainStack.Screen name="Walkthrough" component={Walkthrough} />
      <MainStack.Screen name="Review" component={Review} />
      <MainStack.Screen name="Feedback" component={Feedback} />
      <MainStack.Screen name="ChangePassword" component={ChangePassword} />
      <MainStack.Screen name="ProfileEdit" component={ProfileEdit} />
      <MainStack.Screen name="ChangeLanguage" component={ChangeLanguage} />
      <MainStack.Screen name="ProductDetail" component={ProductDetail} />
      <MainStack.Screen name="AddPlace" component={AddPlace} />
      <MainStack.Screen name="EventList" component={EventList} />
      <MainStack.Screen name="EventDetail" component={EventDetail} />
      <MainStack.Screen name="AddEvent" component={AddEvent} />
      <MainStack.Screen name="Report" component={Report} />
      <MainStack.Screen name="BlockedUsers" component={BlockedUsers} />
    </MainStack.Navigator>
  );
}

function BottomTabNavigator() {
  const {t} = useTranslation();
  const {colors} = useTheme();
  const font = useFont();
  const user = useSelector(userSelect);

  return (
    <BottomTab.Navigator
      initialRouteName="Home"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        inactiveTintColor: BaseColor.grayColor,
        tabBarShowLabel: true,
        tabBarShowIcon: true,
        tabBarLabelStyle: {
          fontSize: 12,
          fontFamily: font,
        },
        tabBarStyle: {borderTopWidth: 1},
      }}>
      <BottomTab.Screen
        name="Home"
        component={Home}
        options={{
          title: t('home'),
          tabBarIcon: ({color}) => {
            return <Icon color={color} name="home" size={20} solid />;
          },
        }}
      />
      <BottomTab.Screen
        name="Search"
        component={SearchHistory}
        options={{
          title: t('Recherche'),
          tabBarIcon: ({color}) => {
            return <Icon color={color} name="search" size={20} solid />;
          },
        }}
      />
      <BottomTab.Screen
        name="Wishlist"
        component={user ? Wishlist : Walkthrough}
        options={{
          title: t('Favoris'),
          tabBarIcon: ({color}) => {
            return <Icon color={color} name="heart" size={20} solid />;
          },
        }}
      />
      <BottomTab.Screen
        name="Profile"
        component={user ? Profile : Walkthrough}
        options={{
          title: t('account'),
          tabBarIcon: ({color}) => {
            return <Icon solid color={color} name="user-circle" size={20} />;
          },
        }}
      />
    </BottomTab.Navigator>
  );
}
