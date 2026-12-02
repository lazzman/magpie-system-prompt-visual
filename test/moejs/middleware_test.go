package middlewaretest

import (
	"os"
	"testing"

	"github.com/MoeForge/moejs"
)

func TestMiddlewareInMagpieRuntime(t *testing.T) {
	raw, err := os.ReadFile("../../system-prompt.middleware.js")
	if err != nil {
		t.Fatal(err)
	}
	mod, err := moejs.Compile("system-prompt.middleware.js", string(raw))
	if err != nil {
		t.Fatal(err)
	}
	runtime := moejs.NewRuntime(moejs.Options{})
	if err := runtime.Load(mod); err != nil {
		t.Fatal(err)
	}
	options := map[string]any{
		"system_prompt": "全局",
		"override":      true,
		"channels": map[string]any{
			"alpha": map[string]any{
				"system_prompt": "渠道",
				"modelOverrides": map[string]any{
					"exact": map[string]any{"system_prompt": "模型"},
					"off":   map[string]any{"enabled": false},
				},
			},
		},
	}
	cases := []struct {
		name     string
		hook     string
		protocol string
		model    string
		options  map[string]any
		body     map[string]any
		field    string
		want     string
	}{
		{"基础配置", "onRequest", "responses", "exact", map[string]any{"system_prompt": "新增", "override": true}, map[string]any{"instructions": "原始"}, "instructions", "原始\n新增"},
		{"旧模型筛选不再限制注入", "onRequest", "responses", "exact", map[string]any{"system_prompt": "新增", "models": []any{"不匹配"}}, map[string]any{}, "instructions", "新增"},
		{"扩展延迟注入", "onRequest", "responses", "exact", options, map[string]any{}, "", ""},
		{"模型精确命中", "onProvider", "responses", "exact", options, map[string]any{}, "instructions", "模型"},
		{"渠道回退", "onProvider", "anthropic", "other", options, map[string]any{"system": "原始"}, "system", "原始\n渠道"},
		{"关闭模型", "onProvider", "responses", "off", options, map[string]any{}, "", ""},
		{"Chat", "onProvider", "chat", "exact", options, map[string]any{"messages": []any{}}, "messages", ""},
		{"Gemini", "onProvider", "gemini", "exact", options, map[string]any{}, "systemInstruction", ""},
	}
	for _, item := range cases {
		t.Run(item.name, func(t *testing.T) {
			hook, err := mod.Hook(item.hook)
			if err != nil {
				t.Fatal(err)
			}
			body, err := runtime.FromGo(item.body)
			if err != nil {
				t.Fatal(err)
			}
			context, err := runtime.FromGo(map[string]any{
				"protocol": item.protocol, "agent": "codex", "state": map[string]any{}, "options": item.options,
				"provider": map[string]any{"id": "alpha", "model": item.model},
			})
			if err != nil {
				t.Fatal(err)
			}
			value, err := runtime.Call(hook, body, context)
			if err != nil {
				t.Fatal(err)
			}
			result, err := runtime.ToGo(value)
			if err != nil {
				t.Fatal(err)
			}
			if item.field == "" {
				if result != nil {
					t.Fatalf("应保持原请求，实际：%#v", result)
				}
				return
			}
			parsed, ok := result.(map[string]any)
			if !ok {
				t.Fatalf("应返回请求对象，实际：%#v", result)
			}
			if item.want != "" && parsed[item.field] != item.want {
				t.Fatalf("注入结果错误：%#v", parsed)
			}
			if parsed[item.field] == nil {
				t.Fatalf("缺少协议字段：%s", item.field)
			}
		})
	}
}
