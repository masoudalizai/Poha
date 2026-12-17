require "xcodeproj"
project = Xcodeproj::Project.open(Dir["ios/*.xcodeproj"].first)
target = project.targets.find { |item| item.product_type == "com.apple.product-type.application" }
objects = Xcodeproj::Project::Object
[
  ["ml-explore/mlx-swift", "0.33.0", %w[MLX MLXNN]],
  ["ml-explore/mlx-swift-lm", "3.33.0", %w[MLXEmbedders]],
  ["huggingface/swift-transformers", "1.3.0", %w[Tokenizers]]
].each do |repo, version, products|
  url = "https://github.com/#{repo}.git"
  references = project.root_object.package_references
  package = references.find { |ref| ref.repositoryURL == url }
  unless package
    package = project.new(objects::XCRemoteSwiftPackageReference)
    package.repositoryURL = url
    references << package
  end
  package.requirement = { "kind" => "exactVersion", "version" => version }
  products.each do |name|
    next if target.package_product_dependencies.any? { |dep| dep.product_name == name }
    dep = project.new(objects::XCSwiftPackageProductDependency)
    dep.package = package
    dep.product_name = name
    target.package_product_dependencies << dep
    build = project.new(objects::PBXBuildFile)
    build.product_ref = dep
    target.frameworks_build_phase.files << build
  end
end
%w[OfflineAssets.swift PohaSearch.swift PohaSearch.m].each do |file|
  path = "../native/#{file}"
  next if project.files.any? { |ref| ref.path == path }
  target.add_file_references([project.main_group.new_file(path)])
end
target.build_configurations.each do |config|
  config.build_settings["DEVELOPMENT_TEAM"] = ENV.fetch("POHA_TEAM")
  config.build_settings["PRODUCT_BUNDLE_IDENTIFIER"] = ENV.fetch("POHA_BUNDLE_ID", "com.masoudalizai.poha")
  config.build_settings["CODE_SIGN_STYLE"] = "Automatic"
end
project.save
