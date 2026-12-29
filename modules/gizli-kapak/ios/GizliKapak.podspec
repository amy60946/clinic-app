Pod::Spec.new do |s|
  s.name           = 'GizliKapak'
  s.version        = '1.0.0'
  s.summary        = 'Uygulama geçiş ekranında içerik görünmesin'
  s.author         = 'Leikki'
  s.homepage       = 'https://leikki.com.tr'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.source         = { :path => '.' }
  s.static_framework = true
  s.swift_version  = '5.9'
  s.dependency 'ExpoModulesCore'
  s.source_files   = '*.swift'
end
