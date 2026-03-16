package main

import (
	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"go-backend/api"
	"log"
)

// @title Novel Storyboard API
// @version 1.0
// @description 小说分镜生成服务
// @host localhost:8080
// @BasePath /api
func main() {

	r := gin.Default()
	r.Use(cors.Default())

	r.POST("/api/storyboard", api.HandlerStoryboard)
	r.POST("/api/image", api.HandlerImage)
	if err := r.Run(":8080"); err != nil {
		log.Fatal(err)
	}
}
