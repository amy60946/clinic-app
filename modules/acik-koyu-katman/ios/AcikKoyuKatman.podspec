Pod::Spec.new do |s|
  s.name           = 'AcikKoyuKatman'
  s.version        = '1.0.0'
  s.summary        = 'React Native yamaları: degrade ve gölge renkleri, yazarken harf kaybı'
  s.author         = 'Moyo'
  s.homepage       = 'https://moyoapp.com.tr'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.source         = { :path => '.' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files   = '*.{h,m}'
end
