import { createContext, useContext, useState, useEffect } from 'react';
import { getTheme } from '@/themes';

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const [themeName, setThemeName] = useState(() => {
    // Load theme from localStorage or default to 'default'
    return localStorage.getItem('selectedTheme') || 'default';
  });

  const changeTheme = (newThemeName) => {
    setThemeName(newThemeName);
    localStorage.setItem('selectedTheme', newThemeName);
  };

  // Apply theme to body
  useEffect(() => {
    document.body.style.backgroundColor = getTheme(themeName).theme.palette.background.default;
  }, [themeName]);

  const value = {
    theme: getTheme(themeName).theme,
    themeName,
    changeTheme,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
