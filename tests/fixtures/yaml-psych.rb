# Records what Ruby's Psych (libyaml, in C) says about the files of yaml-cases.mjs.
require 'yaml'; require 'json'
Encoding.default_external = Encoding::UTF_8
cases = JSON.parse(STDIN.read)
answers = cases['broken'].merge(cases['good']).to_h do |name, text|
  [name, begin { ok: true, json: JSON.generate(YAML.load(text, aliases: true)) }
  rescue Psych::SyntaxError => e then { ok: false, message: e.problem, line: e.line }
  rescue StandardError => e then { ok: false, message: e.message } end]
end
tool = "Psych #{Psych::VERSION}, libyaml #{Psych::LIBYAML_VERSION}"
File.write(File.join(__dir__, 'yaml-psych.json'), JSON.pretty_generate({ tool: tool, answers: answers }) + "\n")
